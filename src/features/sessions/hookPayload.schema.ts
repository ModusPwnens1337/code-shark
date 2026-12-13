import { z } from 'zod'
import { HookEventName } from '@/src/features/sessions/sessions.types'

export const HookPayloadSchema = z
    .object({
        session_id: z.string(),
        hook_event_name: z.nativeEnum(HookEventName),
        ts: z.number(),
        cwd: z.string().optional(),
        prompt: z.string().optional(),
        tool_name: z.string().optional(),
        tool_use_id: z.string().optional(),
        tool_input: z.record(z.string(), z.unknown()).optional(),
        tool_response: z.unknown().optional(),
        agent_id: z.string().optional(),
        agent_type: z.string().optional(),
        agent: z.string().optional(),
    })
    .passthrough()

export type HookPayload = z.infer<typeof HookPayloadSchema>

export const FileInputSchema = z.object({ file_path: z.string(), offset: z.number().optional(), limit: z.number().optional() })

export const SearchInputSchema = z.object({ pattern: z.string(), path: z.string().optional(), glob: z.string().optional() })

export const BashInputSchema = z.object({ command: z.string(), description: z.string().optional() })

export const AgentInputSchema = z.object({ description: z.string().optional(), subagent_type: z.string().optional() })

export const WebInputSchema = z.object({ url: z.string().optional(), query: z.string().optional() })

export const ReadResponseSchema = z.object({ file: z.object({ startLine: z.number(), numLines: z.number() }) })

export const EditResponseSchema = z.object({ structuredPatch: z.array(z.object({ newStart: z.number(), newLines: z.number() })).min(1) })

export const FilenamesResponseSchema = z.object({ filenames: z.array(z.string()) })

export const AgentResponseSchema = z.object({ agentId: z.string() })
