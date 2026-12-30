import { fromCodex } from '@/src/features/hook/codexPayload.mapper'
import { fromCopilot } from '@/src/features/hook/copilotPayload.mapper'
import { AgentName, JsonObject, ReadFile, text } from '@/src/features/hook/hook.types'

export function detectAgent(payload: JsonObject, installedFor: AgentName | null): AgentName {
    const transcript = text(payload.transcript_path) ?? ''
    if (/[\\/]\.claude[\\/]projects[\\/]/.test(transcript)) return AgentName.Claude
    if ('turn_id' in payload || /[\\/]\.codex[\\/]|[\\/]rollout-[^\\/]*\.jsonl$/.test(transcript)) return AgentName.Codex
    if ('timestamp' in payload || /[\\/]\.copilot[\\/]/.test(transcript)) return AgentName.Copilot
    return installedFor ?? AgentName.Claude
}

export function parseAgentName(value: string | undefined): AgentName | null {
    return Object.values(AgentName).find((name) => name === value) ?? null
}

export function toClaudeRecords(agent: AgentName, payload: JsonObject, readFile: ReadFile, mcpServers: () => string[]): JsonObject[] {
    if (agent === AgentName.Copilot) return fromCopilot(payload, readFile, mcpServers())
    if (agent === AgentName.Codex) return fromCodex(payload, readFile)
    return [payload]
}
