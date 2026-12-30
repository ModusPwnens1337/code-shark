import { bashOutput } from '@/src/features/sessions/bashOutput.mapper'
import { HookPayload } from '@/src/features/sessions/hookPayload.schema'
import { HookEventName } from '@/src/features/sessions/sessions.types'

function payload(overrides: Partial<HookPayload>): HookPayload {
    return { session_id: 's1', hook_event_name: HookEventName.PostToolUse, ts: 1, tool_name: 'Bash', ...overrides }
}

describe('bashOutput', () => {
    test('joins what a command printed and its errors', () => {
        expect(bashOutput(payload({ tool_response: { stdout: '2 passed', stderr: 'slow' } }))).toBe('2 passed\nslow')
        expect(bashOutput(payload({ tool_response: { stdout: '2 passed' } }))).toBe('2 passed\n')
    })

    test('reads a failed command from its error', () => {
        expect(bashOutput(payload({ hook_event_name: HookEventName.PostToolUseFailure, error: 'Exit code 1\n1 failed' }))).toBe('Exit code 1\n1 failed')
    })

    test.each([
        [{ tool_response: 'plain text' }],
        [{}],
        [{ hook_event_name: HookEventName.PostToolUseFailure }],
    ])('is empty for %p', (overrides) => {
        expect(bashOutput(payload(overrides))).toBe('')
    })
})
