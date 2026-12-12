import { z } from 'zod'
import { BashInputSchema, HookPayload } from '@/src/features/sessions/hookPayload.schema'
import { HookEventName, TestResult, ToolName } from '@/src/features/sessions/sessions.types'

const TEST_COMMAND = /\bplaywright\b|\bpnpm\b.*\btest:(web|api)\b/

const BashResponseSchema = z.object({ stdout: z.string().default(''), stderr: z.string().default('') })

export function isTestCommand(command: string): boolean {
    return TEST_COMMAND.test(command)
}

function count(output: string, word: string): number {
    const match = output.match(new RegExp(`(\\d+) ${word}\\b`))
    return match ? Number(match[1]) : 0
}

function outputOf(payload: HookPayload): string {
    if (payload.hook_event_name === HookEventName.PostToolUseFailure) return typeof payload.error === 'string' ? payload.error : ''
    const response = BashResponseSchema.safeParse(payload.tool_response)
    return response.success ? `${response.data.stdout}\n${response.data.stderr}` : ''
}

export function testResult(payload: HookPayload): TestResult | null {
    const ended = payload.hook_event_name === HookEventName.PostToolUse || payload.hook_event_name === HookEventName.PostToolUseFailure
    if (!ended || payload.tool_name !== ToolName.Bash) return null
    const input = BashInputSchema.safeParse(payload.tool_input)
    if (!input.success || !isTestCommand(input.data.command)) return null
    const output = outputOf(payload)
    const result = { passed: count(output, 'passed'), failed: count(output, 'failed') }
    return result.passed + result.failed > 0 ? result : null
}
