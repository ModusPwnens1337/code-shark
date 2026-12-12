import { AgentName } from '@/src/features/hook/hook.types'
import { agentLines, defaultAgents, parseAgents, toggleAgents } from '@/src/features/setup/agentChoice.mapper'

describe('defaultAgents', () => {
    test('ticks the agents that have a settings folder in the home folder', () => {
        const homes = new Set(['/home/dev/.copilot', '/home/dev/.codex'])

        expect([...defaultAgents('/home/dev', (path) => homes.has(path))]).toEqual([AgentName.Copilot, AgentName.Codex])
    })

    test('falls back to Claude Code when none are found', () => {
        expect([...defaultAgents('/home/dev', () => false)]).toEqual([AgentName.Claude])
    })
})

describe('parseAgents', () => {
    test('reads a comma-separated list in any case', () => {
        expect(parseAgents('Codex, claude')).toEqual([AgentName.Claude, AgentName.Codex])
    })

    test('names an agent it does not know', () => {
        expect(() => parseAgents('claude,cursor')).toThrow('Unknown agent: cursor')
    })
})

describe('toggleAgents and agentLines', () => {
    test('switches agents by number or name and shows the checklist', () => {
        const chosen = toggleAgents(new Set([AgentName.Claude]), '1 codex')

        expect(agentLines(chosen)).toEqual([
            '   1. [ ] Claude Code',
            '   2. [ ] GitHub Copilot (CLI and VS Code agent mode)',
            '   3. [x] OpenAI Codex (CLI and IDE extension)',
        ])
    })
})
