import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { detectAgent, toClaudeRecords } from '@/src/features/hook/agentPayload.mapper'
import { AgentName, JsonObject } from '@/src/features/hook/hook.types'
import { parseSharkEvent } from '@/src/features/sessions/sessionEvents.mapper'

const PROJECT = '/home/vscode/codeshark-probe'

const FILES: Record<string, string> = {
    [`${PROJECT}/README.md`]: '# Petshop\n\nA made-up shop for testing Code Shark. The shark swam here.\n',
}

function recording(name: string): JsonObject[] {
    return readFileSync(join(__dirname, '../../../../fixtures/probes', `${name}.jsonl`), 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => {
            const parsed = JSON.parse(line)
            return parsed.payload ?? parsed
        })
}

function replay(name: string): string[] {
    return recording(name).flatMap((payload) =>
        toClaudeRecords(detectAgent(payload), payload, (path) => FILES[path] ?? null, () => ['everything']).map((record) => {
            const event = parseSharkEvent(JSON.stringify({ ...record, ts: 1 }), 'id', PROJECT)
            const targets = event?.targets.map((target) => (target.line ? `${target.path}:${target.line}-${target.endLine}` : target.path)) ?? []
            return event ? [event.caption, ...targets].join(' | ') : 'dropped'
        }),
    )
}

describe('detectAgent', () => {
    test.each([
        ['claude', AgentName.Claude],
        ['copilot-pascal', AgentName.Copilot],
        ['codex', AgentName.Codex],
    ])('tells %s payloads apart', (name, agent) => {
        expect(new Set(recording(name).map(detectAgent))).toEqual(new Set([agent]))
    })

    test('keeps Claude payloads that carry a model', () => {
        const withModel = recording('claude').map((payload) => ({ ...payload, model: 'claude-opus-5-5', context_window: { context_window_size: 1000000 } }))
        expect(new Set(withModel.map(detectAgent))).toEqual(new Set([AgentName.Claude]))
    })
})

describe('Copilot recordings', () => {
    const events = replay('copilot-pascal')

    test('read every event', () => {
        expect(events).not.toContain('dropped')
    })

    test.each([
        'Finished Read | src/orders/orders.types.ts:3-8',
        'Found 2 files | src/pets/pets.service.ts | src/orders/orders.service.ts',
        'Writing pets/pets.constants.ts | src/pets/pets.constants.ts',
        'Edited README.md, line 3 | README.md:3-3',
        'Bash failed',
        'Everything: echo | mcp:Everything/echo',
        'Running: Count lines in scripts/count.sh | scripts/count.sh',
        'A baby shark swims home',
    ])('shows %s', (event) => {
        expect(events).toContain(event)
    })
})

describe('Codex recordings', () => {
    const events = replay('codex')

    test('read every event', () => {
        expect(events).not.toContain('dropped')
    })

    test.each([
        'Reading orders/orders.types.ts, lines 3–8 | src/orders/orders.types.ts:3-8',
        'Searching src for "createOrder" | src',
        'Looking for *.types.ts in src | src',
        'Writing pets/pets.constants.ts | src/pets/pets.constants.ts',
        'Edited README.md, line 3 | README.md:3-3',
        'Everything: echo | mcp:Everything/echo',
        'Sending a baby shark: count_script',
    ])('shows %s', (event) => {
        expect(events).toContain(event)
    })

    test('marks the sandbox failure before each retried command', () => {
        expect(events.filter((event) => event === 'Bash failed')).toHaveLength(3)
    })
})
