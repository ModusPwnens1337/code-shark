import { parseSharkEvent, toSharkEvent } from '@/src/features/sessions/sessionEvents.mapper'
import { HookPayload } from '@/src/features/sessions/hookPayload.schema'
import { HookEventName, SharkEventKind } from '@/src/features/sessions/sessions.types'
import { checkMap, checkReview } from '@/src/features/treasureMaps/treasureCheck.mapper'

const BASE = '/home/dev/petshop'
const CONTROLLER = `${BASE}/web/app/controllers/api/AuthController.php`

function payload(overrides: Partial<HookPayload>): HookPayload {
    return { session_id: 'session-1', hook_event_name: HookEventName.PreToolUse, ts: 1000, cwd: BASE, ...overrides }
}

describe('toSharkEvent', () => {
    test('turns a Read into a target relative to the sandbox with its line range', () => {
        const event = toSharkEvent(payload({ tool_name: 'Read', tool_input: { file_path: CONTROLLER, offset: 20, limit: 40 } }), 'id-1', BASE)

        expect(event).toMatchObject({
            id: 'id-1',
            sessionId: 'session-1',
            kind: SharkEventKind.ToolStart,
            tool: 'Read',
            caption: 'Reading api/AuthController.php, lines 20–59',
            targets: [{ path: 'web/app/controllers/api/AuthController.php', outside: false, line: 20, endLine: 59 }],
        })
    })

    test('uses the lines actually read once the Read finishes', () => {
        const event = toSharkEvent(
            payload({
                hook_event_name: HookEventName.PostToolUse,
                tool_name: 'Read',
                tool_input: { file_path: CONTROLLER, limit: 40 },
                tool_response: { type: 'text', file: { filePath: CONTROLLER, numLines: 40, startLine: 1, totalLines: 355 } },
            }),
            'id-2',
            BASE,
        )

        expect(event.targets).toEqual([{ path: 'web/app/controllers/api/AuthController.php', outside: false, line: 1, endLine: 40 }])
    })

    test('resolves Grep matches against the session folder', () => {
        const event = toSharkEvent(
            payload({
                hook_event_name: HookEventName.PostToolUse,
                tool_name: 'Grep',
                tool_input: { pattern: 'function login', path: `${BASE}/web/app/controllers/api` },
                tool_response: { mode: 'files_with_matches', filenames: ['web/app/controllers/api/AuthController.php'] },
            }),
            'id-3',
            BASE,
        )

        expect(event.caption).toBe('Found 1 file')
        expect(event.targets.map((target) => target.path)).toEqual(['web/app/controllers/api/AuthController.php'])
    })

    test('describes a Grep before it runs', () => {
        const event = toSharkEvent(payload({ tool_name: 'Grep', tool_input: { pattern: 'function login', path: `${BASE}/web/app` } }), 'id', BASE)

        expect(event.caption).toBe('Searching web/app for "function login"')
        expect(event.targets[0].path).toBe('web/app')
    })

    test('marks files outside the sandbox', () => {
        const event = toSharkEvent(payload({ tool_name: 'Read', tool_input: { file_path: '/tmp/scratch/notes.md' } }), 'id', BASE)

        expect(event.targets).toEqual([{ path: '/tmp/scratch/notes.md', outside: true, line: null, endLine: null }])
    })

    test('uses the exact changed lines of an Edit', () => {
        const event = toSharkEvent(
            payload({
                hook_event_name: HookEventName.PostToolUse,
                tool_name: 'Edit',
                tool_input: { file_path: CONTROLLER, old_string: 'a', new_string: 'b' },
                tool_response: { structuredPatch: [{ oldStart: 12, oldLines: 1, newStart: 12, newLines: 3 }] },
            }),
            'id',
            BASE,
        )

        expect(event.caption).toBe('Edited api/AuthController.php, lines 12–14')
        expect(event.targets[0]).toMatchObject({ line: 12, endLine: 14 })
    })

    test('links a subagent launch to the baby shark it spawns', () => {
        const event = toSharkEvent(
            payload({
                hook_event_name: HookEventName.PostToolUse,
                tool_name: 'Agent',
                tool_input: { description: 'Read backend/package.json', subagent_type: 'general-purpose' },
                tool_response: { status: 'async_launched', agentId: 'agent-7' },
            }),
            'id',
            BASE,
        )

        expect(event.spawnedAgentId).toBe('agent-7')
    })

    test('names the treasure map when Claude finishes writing one', () => {
        const write = (hook: HookEventName, filePath: string) =>
            toSharkEvent(payload({ hook_event_name: hook, tool_name: 'Write', tool_input: { file_path: filePath } }), 'id', BASE).mapName

        expect(write(HookEventName.PostToolUse, `${BASE}/.codeshark/maps/pet-profile.json`)).toBe('pet-profile')
        expect(write(HookEventName.PreToolUse, `${BASE}/.codeshark/maps/pet-profile.json`)).toBeNull()
        expect(write(HookEventName.PostToolUse, `${BASE}/.codeshark/maps/notes.md`)).toBeNull()
        expect(write(HookEventName.PostToolUse, `${BASE}/plans/pet-profile.json`)).toBeNull()
    })

    test('names the review when Claude writes one', () => {
        const event = toSharkEvent(
            payload({ hook_event_name: HookEventName.PostToolUse, tool_name: 'Write', tool_input: { file_path: `${BASE}/.codeshark/reviews/shop-42.json` } }),
            'id',
            BASE,
        )

        expect([event.reviewName, event.mapName]).toEqual(['shop-42', null])
    })

    test.each([
        [HookEventName.PostToolUse, { tool_response: { stdout: 'Running 3 tests\n  3 passed (4.2s)', stderr: '' } }, { passed: 3, failed: 0 }, 'Tests: all 3 passed'],
        [HookEventName.PostToolUseFailure, { error: 'Exit code 1\n  1 failed\n  2 passed (5s)' }, { passed: 2, failed: 1 }, 'Tests: 1 failed, 2 passed'],
    ])('reads a Playwright run on %s and sends the shark to the Playwright dock', (hook, extra, result, caption) => {
        const command = 'corepack pnpm exec playwright test --project=web src/web/tests/Profile.spec.ts'
        const event = toSharkEvent(payload({ hook_event_name: hook, tool_name: 'Bash', tool_input: { command }, ...extra }), 'id', BASE)

        expect(event).toMatchObject({ kind: 'toolEnd', testResult: result, caption, targets: [{ path: 'mcp:Playwright/test run', outside: true }] })
    })

    test('leaves the test result empty for other commands', () => {
        const event = toSharkEvent(
            payload({ hook_event_name: HookEventName.PostToolUse, tool_name: 'Bash', tool_input: { command: 'npm run validate' }, tool_response: { stdout: '175 passed' } }),
            'id',
            BASE,
        )

        expect(event.testResult).toBeNull()
    })

    test('names the treasure map when Claude reads one to build from it', () => {
        const event = toSharkEvent(
            payload({ hook_event_name: HookEventName.PostToolUse, tool_name: 'Read', tool_input: { file_path: `${BASE}/.codeshark/maps/shop-42.json` } }),
            'id',
            BASE,
        )

        expect(event.mapName).toBe('shop-42')
    })

    describe('after codeshark check', () => {
        const map = { name: 'shop-42', title: 'Pets', summary: '', change: [], create: [], risks: [] }
        const validMap = checkMap('shop-42', { ok: true, map }, () => true).lines.join('\n')
        const validReview = checkReview('shop-42', { ok: true, review: { name: 'shop-42', title: 'Pets', findings: [] } }, () => true).lines.join('\n')
        const brokenMap = checkMap('shop-42', { ok: false, reason: 'invalid', detail: 'title: Required' }, () => true).lines.join('\n')

        test.each([
            ['a passing map check', 'codeshark check shop-42', validMap, ['shop-42', null]],
            ['a passing review check', 'codeshark check shop-42', validReview, [null, 'shop-42']],
            ['a failing check', 'codeshark check shop-42', brokenMap, [null, null]],
            ['a chained command', "cat > .codeshark/maps/shop-42.json <<'EOF'\n{}\nEOF\ncodeshark check shop-42 && git status", `${validMap}\nM src/pet.ts`, ['shop-42', null]],
            ['a command that only mentions it', 'echo "run codeshark check shop-42"; cat old.log', validMap, [null, null]],
        ])('handles %s', (_, command, stdout, names) => {
            const event = toSharkEvent(payload({ hook_event_name: HookEventName.PostToolUse, tool_name: 'Bash', tool_input: { command }, tool_response: { stdout, stderr: '' } }), 'id', BASE)

            expect([event.mapName, event.reviewName]).toEqual(names)
        })
    })

    test('sends an MCP call to its server dock, named by the action', () => {
        const event = toSharkEvent(payload({ tool_name: 'mcp__claude_ai_Claude_Docs__batch', tool_input: {} }), 'id', BASE)

        expect(event.targets).toEqual([{ path: 'mcp:Claude Docs/batch', outside: true, line: null, endLine: null }])
    })

    test('keeps the subagent that made a call', () => {
        const event = toSharkEvent(payload({ tool_name: 'Read', tool_input: { file_path: CONTROLLER }, agent_id: 'agent-7' }), 'id', BASE)

        expect(event.agentId).toBe('agent-7')
    })

    test.each([
        [{ tool_name: 'Bash', tool_input: { command: 'ls backend/src', description: 'List backend/src directory' } }, 'Running: List backend/src directory'],
        [{ tool_name: 'Agent', tool_input: { description: 'Explore the profile page' } }, 'Sending a baby shark: Explore the profile page'],
        [{ tool_name: 'mcp__claude_ai_Linear__linear_get_task', tool_input: { task_id: 'SHOP-42' } }, 'Linear: get task SHOP-42'],
        [{ tool_name: 'mcp__claude_ai_Linear__linear_create_task', tool_input: { list_id: '1', name: 'Pet Profile: API' } }, 'Linear: create task Pet Profile: API'],
        [{ tool_name: 'mcp__playwright__browser_take_screenshot', tool_input: {} }, 'Playwright: browser take screenshot'],
        [{ hook_event_name: HookEventName.PostToolUse, tool_name: 'mcp__claude_ai_Linear__linear_get_task', tool_input: {} }, 'Linear: get task done'],
        [{ tool_name: 'Glob', tool_input: { pattern: '**/*.vue', path: `${BASE}/web/ui` } }, 'Looking for **/*.vue in web/ui'],
        [{ hook_event_name: HookEventName.UserPromptSubmit, prompt: 'Kick off the   Pet Profile' }, 'New task: Kick off the Pet Profile'],
        [{ hook_event_name: HookEventName.UserPromptSubmit, prompt: '<ide_opened_file>The user opened the file /a/.gitignore in the IDE.</ide_opened_file> Fix the pin' }, 'New task: Fix the pin'],
        [{ hook_event_name: HookEventName.UserPromptSubmit, prompt: '<ide_selection>const a = 1</ide_selection>' }, 'New task'],
        [{ hook_event_name: HookEventName.Stop }, 'Done. Circling until the next task'],
    ])('captions %o', (overrides, caption) => {
        expect(toSharkEvent(payload(overrides as Partial<HookPayload>), 'id', BASE).caption).toBe(caption)
    })
})

describe('parseSharkEvent', () => {
    test('reads a hook line', () => {
        const line = JSON.stringify(payload({ hook_event_name: HookEventName.SessionStart, source: 'startup' }))

        expect(parseSharkEvent(line, 'id', BASE)?.kind).toBe(SharkEventKind.SessionStart)
    })

    test.each(['not json', '{"session_id":"s"}', JSON.stringify(payload({ hook_event_name: 'Notification' as HookEventName }))])('skips %s', (line) => {
        expect(parseSharkEvent(line, 'id', BASE)).toBeNull()
    })
})
