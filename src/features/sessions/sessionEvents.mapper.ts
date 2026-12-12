import { AgentResponseSchema, BashInputSchema, HookPayload, HookPayloadSchema } from '@/src/features/sessions/hookPayload.schema'
import { isSearchCommand } from '@/src/features/sessions/bashCommand.mapper'
import { promptCaption, toolEndCaption, toolStartCaption } from '@/src/features/sessions/eventCaptions.mapper'
import { toolEndTargets, toolStartTargets } from '@/src/features/sessions/toolTargets.mapper'
import { testResult } from '@/src/features/sessions/testResult.mapper'
import {
    DEFAULT_SHARK_FOLDER,
    HookEventName,
    MAPS_SUBFOLDER,
    PathContext,
    REVIEWS_SUBFOLDER,
    SharkEvent,
    SharkEventKind,
    SharkTarget,
    ToolName,
} from '@/src/features/sessions/sessions.types'

const AGENT_LABELS: Record<string, string> = { claude: 'Claude', copilot: 'Copilot', codex: 'Codex' }

const MAP_TOOLS: string[] = [ToolName.Read, ToolName.Write, ToolName.Edit, ToolName.MultiEdit]

type EventBody = { kind: SharkEventKind; caption: string; targets: SharkTarget[] }

type EventBuilder = (payload: HookPayload, context: PathContext) => EventBody

const BUILDERS: Record<HookEventName, EventBuilder> = {
    [HookEventName.SessionStart]: () => ({ kind: SharkEventKind.SessionStart, caption: 'A new dive begins', targets: [] }),
    [HookEventName.UserPromptSubmit]: (payload) => ({ kind: SharkEventKind.Prompt, caption: promptCaption(payload.prompt), targets: [] }),
    [HookEventName.PreToolUse]: (payload, context) => {
        const targets = toolStartTargets(payload, context)
        return { kind: SharkEventKind.ToolStart, caption: toolStartCaption(payload, targets), targets }
    },
    [HookEventName.PostToolUse]: (payload, context) => {
        const targets = toolEndTargets(payload, context)
        return { kind: SharkEventKind.ToolEnd, caption: toolEndCaption(payload, targets), targets }
    },
    [HookEventName.PostToolUseFailure]: (payload, context) => {
        const targets = toolEndTargets(payload, context)
        return { kind: SharkEventKind.ToolEnd, caption: toolEndCaption(payload, targets), targets }
    },
    [HookEventName.SubagentStop]: () => ({ kind: SharkEventKind.SubagentStop, caption: 'A baby shark swims home', targets: [] }),
    [HookEventName.Stop]: () => ({ kind: SharkEventKind.Stop, caption: 'Done. Circling until the next task', targets: [] }),
}

function spawnedAgent(payload: HookPayload): string | null {
    if (payload.hook_event_name !== HookEventName.PostToolUse) return null
    if (payload.tool_name !== ToolName.Agent && payload.tool_name !== ToolName.Task) return null
    const response = AgentResponseSchema.safeParse(payload.tool_response)
    return response.success ? response.data.agentId : null
}

function isSearch(payload: HookPayload): boolean {
    if (payload.tool_name === ToolName.Grep || payload.tool_name === ToolName.Glob) return true
    if (payload.tool_name !== ToolName.Bash) return false
    const input = BashInputSchema.safeParse(payload.tool_input)
    return input.success && isSearchCommand(input.data.command)
}

function touchedFile(payload: HookPayload, targets: SharkTarget[], folder: string): string | null {
    if (payload.hook_event_name !== HookEventName.PostToolUse || !MAP_TOOLS.includes(payload.tool_name ?? '')) return null
    const prefix = `${folder}/`
    const target = targets.find((candidate) => candidate.path.startsWith(prefix) && candidate.path.endsWith('.json'))
    const name = target?.path.slice(prefix.length, -'.json'.length) ?? null
    return name && /^[\w-]+$/.test(name) ? name : null
}

export function toSharkEvent(payload: HookPayload, id: string, baseDir: string, sharkFolder = DEFAULT_SHARK_FOLDER): SharkEvent {
    const body = BUILDERS[payload.hook_event_name](payload, { baseDir, cwd: payload.cwd ?? baseDir })
    return {
        id,
        ts: payload.ts,
        sessionId: payload.session_id,
        agentId: payload.agent_id ?? null,
        agentType: payload.agent_type ?? null,
        agent: AGENT_LABELS[payload.agent ?? ''] ?? 'Claude',
        tool: payload.tool_name ?? null,
        toolUseId: payload.tool_use_id ?? null,
        spawnedAgentId: spawnedAgent(payload),
        mapName: touchedFile(payload, body.targets, `${sharkFolder}/${MAPS_SUBFOLDER}`),
        reviewName: touchedFile(payload, body.targets, `${sharkFolder}/${REVIEWS_SUBFOLDER}`),
        testResult: testResult(payload),
        isSearch: isSearch(payload),
        ...body,
    }
}

export function parseSharkEvent(line: string, id: string, baseDir: string, sharkFolder = DEFAULT_SHARK_FOLDER): SharkEvent | null {
    try {
        const payload = HookPayloadSchema.safeParse(JSON.parse(line))
        return payload.success ? toSharkEvent(payload.data, id, baseDir, sharkFolder) : null
    } catch {
        return null
    }
}
