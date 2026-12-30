import { z } from 'zod'
import { HookPayload } from '@/src/features/sessions/hookPayload.schema'
import { HookEventName } from '@/src/features/sessions/sessions.types'

const BashResponseSchema = z.object({ stdout: z.string().default(''), stderr: z.string().default('') })

export function bashOutput(payload: HookPayload): string {
    if (payload.hook_event_name === HookEventName.PostToolUseFailure) return typeof payload.error === 'string' ? payload.error : ''
    const response = BashResponseSchema.safeParse(payload.tool_response)
    return response.success ? `${response.data.stdout}\n${response.data.stderr}` : ''
}
