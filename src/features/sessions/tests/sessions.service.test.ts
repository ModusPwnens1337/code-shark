import { SessionsService } from '@/src/features/sessions/sessions.service'
import { HookEventName, SharkEventKind } from '@/src/features/sessions/sessions.types'
import { MockSessionsRepository } from '@/src/features/sessions/tests/sessions.repository.mock'

const BASE = '/sandbox'

function line(sessionId: string, ts: number, extra: Record<string, unknown> = {}): string {
    return `${JSON.stringify({ session_id: sessionId, hook_event_name: HookEventName.UserPromptSubmit, ts, prompt: `prompt ${ts}`, ...extra })}\n`
}

describe('SessionsService', () => {
    test('streams only what is written after tailing starts', async () => {
        const repository = new MockSessionsRepository()
        repository.append('old', line('old', 1))
        const service = new SessionsService(repository, BASE)
        await service.startTailing()

        repository.append('old', line('old', 2))
        repository.append('new', line('new', 3))

        expect((await service.poll()).map((event) => event.caption)).toEqual(['New task: prompt 2', 'New task: prompt 3'])
        expect(await service.poll()).toEqual([])
    })

    test('waits for a line to finish before reading it', async () => {
        const repository = new MockSessionsRepository()
        const service = new SessionsService(repository, BASE)
        await service.startTailing()
        const full = line('s', 5)

        repository.append('s', full.slice(0, 20))
        const beforeNewline = await service.poll()
        repository.append('s', full.slice(20))
        const afterNewline = await service.poll()

        expect(beforeNewline).toEqual([])
        expect(afterNewline.map((event) => event.kind)).toEqual([SharkEventKind.Prompt])
    })

    test('gives each event an id from its session and byte offset', async () => {
        const repository = new MockSessionsRepository()
        const service = new SessionsService(repository, BASE)
        await service.startTailing()
        const first = line('s', 1, { prompt: 'héllo' })

        repository.append('s', first + line('s', 2))

        expect((await service.poll()).map((event) => event.id)).toEqual(['s:0', `s:${Buffer.byteLength(first)}`])
    })

    test('skips lines it cannot read and keeps going', async () => {
        const repository = new MockSessionsRepository()
        const service = new SessionsService(repository, BASE)
        await service.startTailing()

        repository.append('s', `not json\n\n${line('s', 9)}`)

        expect((await service.poll()).map((event) => event.ts)).toEqual([9])
    })

    test('starts over when a session file is replaced with a shorter one', async () => {
        const repository = new MockSessionsRepository()
        repository.append('s', line('s', 1) + line('s', 2) + line('s', 3))
        const service = new SessionsService(repository, BASE)
        await service.startTailing()

        repository.replace('s', line('s', 4))

        expect((await service.poll()).map((event) => event.ts)).toEqual([4])
    })

    test('lists recorded sessions, newest first, titled by their first task', async () => {
        const repository = new MockSessionsRepository()
        repository.append('older', line('older', 1000) + line('older', 4000, { hook_event_name: HookEventName.PreToolUse, tool_name: 'Read', tool_input: {} }))
        repository.append('newer', line('newer', 9000, { hook_event_name: HookEventName.SessionStart }))
        repository.append('empty', 'not json\n')

        const sessions = await new SessionsService(repository, BASE).listSessions()

        expect(sessions).toEqual([
            { sessionId: 'newer', title: null, startedAt: 9000, updatedAt: 9000, eventCount: 1, toolCount: 0 },
            { sessionId: 'older', title: 'New task: prompt 1000', startedAt: 1000, updatedAt: 4000, eventCount: 2, toolCount: 1 },
        ])
    })

    test('returns every event of a session for replay, ignoring a half-written last line', async () => {
        const repository = new MockSessionsRepository()
        repository.append('s', line('s', 1) + line('s', 2) + line('s', 3).slice(0, 10))

        const events = await new SessionsService(repository, BASE).getSessionEvents('s')

        expect(events.map((event) => event.ts)).toEqual([1, 2])
    })

    test('returns nothing for a session that was never recorded', async () => {
        expect(await new SessionsService(new MockSessionsRepository(), BASE).getSessionEvents('../../etc/passwd')).toEqual([])
    })

    test('keeps reading a session file that was emptied and then grew past its old size', async () => {
        const repository = new MockSessionsRepository()
        repository.append('s', line('s', 1))
        const service = new SessionsService(repository, BASE)
        await service.startTailing()

        repository.replace('s', '')
        const whileEmpty = await service.poll()
        repository.append('s', line('s', 2) + line('s', 3))

        expect(whileEmpty).toEqual([])
        expect((await service.poll()).map((event) => event.ts)).toEqual([2, 3])
    })

    test('finds the latest event worth a caption across all sessions', async () => {
        const repository = new MockSessionsRepository()
        repository.append('older', line('older', 100, { hook_event_name: HookEventName.Stop }))
        repository.append(
            'newer',
            line('newer', 200, { hook_event_name: HookEventName.PreToolUse, tool_name: 'Read', tool_input: {} }) +
                line('newer', 300, { hook_event_name: HookEventName.PostToolUse, tool_name: 'Read', tool_input: {} }) +
                line('newer', 400).slice(0, 15),
        )

        const latest = await new SessionsService(repository, BASE).latestEvent()

        expect(latest).toMatchObject({ sessionId: 'newer', ts: 200, kind: SharkEventKind.ToolStart })
    })

    test('says Claude is done when the latest session has stopped, even if a background subagent finished after', async () => {
        const repository = new MockSessionsRepository()
        repository.append(
            's',
            line('s', 1) +
                line('s', 2, { hook_event_name: HookEventName.Stop }) +
                line('s', 3, { hook_event_name: HookEventName.SubagentStop, agent_id: 'helper' }),
        )

        expect((await new SessionsService(repository, BASE).latestEvent())?.caption).toBe('Done. Circling until the next task')
    })

    test('reads only the tail of a long session and skips the cut-off first line', async () => {
        const repository = new MockSessionsRepository()
        const filler = line('s', 1, { prompt: 'x'.repeat(70 * 1024) })
        repository.append('s', filler + line('s', 2, { hook_event_name: HookEventName.Stop }))

        expect(await new SessionsService(repository, BASE).latestEvent()).toMatchObject({ ts: 2, id: `s:${Buffer.byteLength(filler)}` })
    })

    test('has no latest event when nothing was recorded', async () => {
        expect(await new SessionsService(new MockSessionsRepository(), BASE).latestEvent()).toBeNull()
    })

    test('orders events from several sessions by time', async () => {
        const repository = new MockSessionsRepository()
        const service = new SessionsService(repository, BASE)
        await service.startTailing()

        repository.append('b', line('b', 20))
        repository.append('a', line('a', 10) + line('a', 30))

        expect((await service.poll()).map((event) => event.ts)).toEqual([10, 20, 30])
    })
})
