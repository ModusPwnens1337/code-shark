import { bashOutput } from '@/src/features/sessions/bashOutput.mapper'
import { bashCommand } from '@/src/features/sessions/bashCommand.mapper'
import { HookPayload } from '@/src/features/sessions/hookPayload.schema'
import { HookEventName, TestResult } from '@/src/features/sessions/sessions.types'

const TEST_COMMAND = /\bplaywright\b|\bpnpm\b.*\btest:(web|api)\b/

export function isTestCommand(command: string): boolean {
    return TEST_COMMAND.test(command)
}

function count(output: string, word: string): number {
    const match = output.match(new RegExp(`(\\d+) ${word}\\b`))
    return match ? Number(match[1]) : 0
}

export function testResult(payload: HookPayload): TestResult | null {
    const ended = payload.hook_event_name === HookEventName.PostToolUse || payload.hook_event_name === HookEventName.PostToolUseFailure
    const command = bashCommand(payload)
    if (!ended || command === null || !isTestCommand(command)) return null
    const output = bashOutput(payload)
    const result = { passed: count(output, 'passed'), failed: count(output, 'failed') }
    return result.passed + result.failed > 0 ? result : null
}
