import { join } from 'node:path'
import { AgentName } from '@/src/features/hook/hook.types'
import { PathProbe } from '@/src/features/project/project.types'

export const AGENT_CHOICES: { agent: AgentName; label: string; folder: string }[] = [
    { agent: AgentName.Claude, label: 'Claude Code', folder: '.claude' },
    { agent: AgentName.Copilot, label: 'GitHub Copilot (CLI and VS Code agent mode)', folder: '.copilot' },
    { agent: AgentName.Codex, label: 'OpenAI Codex (CLI and IDE extension)', folder: '.codex' },
]

export function defaultAgents(homeDir: string, exists: PathProbe): Set<AgentName> {
    const found = AGENT_CHOICES.filter((choice) => exists(join(homeDir, choice.folder))).map((choice) => choice.agent)
    return new Set(found.length ? found : [AgentName.Claude])
}

export function parseAgents(value: string): AgentName[] {
    const names = value.split(',').map((name) => name.trim().toLowerCase())
    const unknown = names.filter((name) => !AGENT_CHOICES.some((choice) => choice.agent === name))
    if (unknown.length) throw new Error(`Unknown agent: ${unknown.join(', ')}. Use claude, copilot or codex.`)
    return AGENT_CHOICES.filter((choice) => names.includes(choice.agent)).map((choice) => choice.agent)
}

export function toggleAgents(chosen: Set<AgentName>, answer: string): Set<AgentName> {
    const next = new Set(chosen)
    for (const token of answer.split(/[\s,]+/).filter(Boolean)) {
        const choice = AGENT_CHOICES[Number(token) - 1] ?? AGENT_CHOICES.find((candidate) => candidate.agent === token.toLowerCase())
        if (!choice) continue
        if (next.has(choice.agent)) next.delete(choice.agent)
        else next.add(choice.agent)
    }
    return next
}

export function agentLines(chosen: Set<AgentName>): string[] {
    return AGENT_CHOICES.map((choice, i) => `  ${String(i + 1).padStart(2)}. ${chosen.has(choice.agent) ? '[x]' : '[ ]'} ${choice.label}`)
}
