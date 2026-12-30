import { checkedNames } from '@/src/features/sessions/checkCommand.mapper'
import { HookPayload } from '@/src/features/sessions/hookPayload.schema'
import { HookEventName } from '@/src/features/sessions/sessions.types'
import { checkMap, checkReview } from '@/src/features/treasureMaps/treasureCheck.mapper'

const CONTEXT = { baseDir: '/p', cwd: '/p' }
const NOTHING = { mapName: null, reviewName: null }

function mapLines(name: string, file = 'src/pet.ts'): string {
    const map = { name, title: 'Pets', summary: '', change: [{ file, why: '' }], create: [], risks: [] }
    return checkMap(name, { ok: true, map }, (path) => path === 'src/pet.ts').lines.join('\n')
}

function reviewLines(name: string): string {
    return checkReview(name, { ok: true, review: { name, title: 'Pets', findings: [] } }, () => true).lines.join('\n')
}

function brokenMap(name: string): string {
    return checkMap(name, { ok: false, reason: 'invalid', detail: 'title: Required' }, () => true).lines.join('\n')
}

function brokenReview(name: string): string {
    return checkReview(name, { ok: false, reason: 'invalid', detail: 'title: Required' }, () => true).lines.join('\n')
}

function ran(command: string, stdout: string, overrides: Partial<HookPayload> = {}): HookPayload {
    return { session_id: 's1', hook_event_name: HookEventName.PostToolUse, ts: 1, tool_name: 'Bash', tool_input: { command }, tool_response: { stdout, stderr: '' }, ...overrides }
}

describe('checkedNames', () => {
    test.each([
        'codeshark check pets',
        'codeshark check "pets"',
        "codeshark check 'pets'",
        '/usr/local/bin/codeshark check pets',
        'npx codeshark check pets',
        'npx @dmriley11/codeshark check pets',
        'npx -y @dmriley11/codeshark check pets',
        'cd /p; codeshark check pets 2>&1 | tail -3',
        'cd /p && (codeshark check pets 2>/dev/null || curl -s http://localhost:7777/api/maps/pets)',
        '(command -v codeshark >/dev/null && codeshark check pets) || curl -s http://localhost:7777/api/maps/pets',
        "cat > .codeshark/maps/pets.json <<'EOF'\n{}\nEOF\ncodeshark check pets; git status --short",
    ])('finds the check in %s', (command) => {
        expect(checkedNames(ran(command, mapLines('pets')), CONTEXT)).toEqual({ mapName: 'pets', reviewName: null })
    })

    test.each([
        'echo "codeshark check pets"',
        'grep -rn "codeshark check pets" README.md',
        '# codeshark check pets',
        'my-codeshark check pets',
        'codeshark check $slug',
        'codeshark start',
    ])('ignores %s', (command) => {
        expect(checkedNames(ran(command, mapLines('pets')), CONTEXT)).toEqual(NOTHING)
    })

    test('names a map and a review that share a slug', () => {
        expect(checkedNames(ran('codeshark check pets', `${mapLines('pets')}\n${reviewLines('pets')}`), CONTEXT)).toEqual({ mapName: 'pets', reviewName: 'pets' })
    })

    test('judges the map and the review by their own lines', () => {
        const failed = (error: string) => ran('codeshark check pets', '', { hook_event_name: HookEventName.PostToolUseFailure, tool_response: undefined, error: `Exit code 1\n${error}` })

        expect(checkedNames(failed(`${mapLines('pets')}\n${brokenReview('pets')}`), CONTEXT)).toEqual({ mapName: 'pets', reviewName: null })
        expect(checkedNames(failed(`${brokenMap('pets')}\n${reviewLines('pets')}`), CONTEXT)).toEqual({ mapName: null, reviewName: 'pets' })
    })

    test('names a map whose check passed before a later command failed', () => {
        const payload = ran('codeshark check pets; ls missing', '', { hook_event_name: HookEventName.PostToolUseFailure, tool_response: undefined, error: `Exit code 2\n${mapLines('pets')}\nls: missing` })

        expect(checkedNames(payload, CONTEXT).mapName).toBe('pets')
    })

    test('takes the last passing check', () => {
        const output = `${mapLines('pets')}\n${mapLines('orders')}\n${brokenMap('staff')}`

        expect(checkedNames(ran('codeshark check pets; codeshark check orders; codeshark check staff', output), CONTEXT).mapName).toBe('orders')
    })

    test('ignores a passing line for a slug that was not checked', () => {
        expect(checkedNames(ran('codeshark check pets; cat notes.txt', `${brokenMap('pets')}\n${mapLines('pets-old')}`), CONTEXT)).toEqual(NOTHING)
    })

    test('names nothing when a pipe leaves only a warning', () => {
        const lines = mapLines('pets', 'src/typo.ts').split('\n')

        expect(lines).toHaveLength(2)
        expect(checkedNames(ran('codeshark check pets | tail -1', lines[1]), CONTEXT)).toEqual(NOTHING)
    })

    test.each([
        ['after a cd', 'cd /other && codeshark check pets', '/p'],
        ['from the session folder', 'codeshark check pets', '/other'],
    ])('ignores a check in another project, %s', (_, command, cwd) => {
        expect(checkedNames(ran(command, mapLines('pets')), { ...CONTEXT, cwd })).toEqual(NOTHING)
    })

    test('names nothing before the check runs or for another tool', () => {
        expect(checkedNames(ran('codeshark check pets', '', { hook_event_name: HookEventName.PreToolUse, tool_response: undefined }), CONTEXT)).toEqual(NOTHING)
        expect(checkedNames(ran('codeshark check pets', mapLines('pets'), { tool_name: 'mcp__shell__run' }), CONTEXT)).toEqual(NOTHING)
    })
})
