import { join, relative } from 'node:path'
import { CODEX_WINDOWS_COMMAND, copilotHooksFile, hasCodeSharkHooks, hookCommand, withCodeSharkHooks, withoutCodeSharkHooks } from '@/src/features/setup/claudeSettings.mapper'
import { SetupRepository } from '@/src/features/setup/setup.repository'
import { CLAUDE_EVENTS, CODEX_EVENTS, COPILOT_EVENTS, COPILOT_HOOKS_FILE, ClaudeSettings, HOOK_SCRIPT, HookEvents, OLD_COMMAND_FILES, SKILL_MARKER, SKILL_NAMES, SetupStep } from '@/src/features/setup/setup.types'
import { CONFIG_FILE, WHOLE_PROJECT } from '@/src/features/project/project.types'
import { AgentName } from '@/src/features/hook/hook.types'

export type SetupPaths = {
    projectDir: string
    homeDir: string
    nodePath: string
    hookScript: string
    skillsDir: string
    windows?: boolean
}

type SettingsHook = { command: string; events: HookEvents; label: string; extra?: Record<string, string> }

function toJson(settings: ClaudeSettings): string {
    return `${JSON.stringify(settings, null, 2)}\n`
}

function parseSettings(text: string | null, path: string): ClaudeSettings {
    if (!text?.trim()) return {}
    try {
        return JSON.parse(text) as ClaudeSettings
    } catch {
        throw new Error(`${path} is not valid JSON. Fix it, then run this again.`)
    }
}

function changed(steps: SetupStep[]): SetupStep[] {
    return steps.filter((step) => step.before !== step.after)
}

export class SetupService {
    constructor(
        private readonly repository: SetupRepository,
        private readonly paths: SetupPaths,
    ) {}

    private get claudeSettingsPath(): string {
        return join(this.paths.projectDir, '.claude', 'settings.local.json')
    }

    private get copilotHooksPath(): string {
        return join(process.env.COPILOT_HOME ?? join(this.paths.homeDir, '.copilot'), 'hooks', COPILOT_HOOKS_FILE)
    }

    private get codexHooksPath(): string {
        return join(process.env.CODEX_HOME ?? join(this.paths.homeDir, '.codex'), 'hooks.json')
    }

    private label(path: string): string {
        if (path.startsWith(this.paths.projectDir)) return relative(this.paths.projectDir, path)
        return path.startsWith(this.paths.homeDir) ? `~/${relative(this.paths.homeDir, path)}` : path
    }

    private command(agent: AgentName, projectDir?: string): string {
        return hookCommand({ nodePath: this.paths.nodePath, hookScript: this.paths.hookScript, agent, projectDir, windows: this.paths.windows })
    }

    async planConfig(roots: string[]): Promise<SetupStep[]> {
        const path = join(this.paths.projectDir, CONFIG_FILE)
        const before = await this.repository.readText(path)
        if (before === null && roots.length === 1 && roots[0] === WHOLE_PROJECT) return []
        const current = before ? (JSON.parse(before) as Record<string, unknown>) : {}
        const after = `${JSON.stringify({ ...current, roots }, null, 2)}\n`
        const where = roots[0] === WHOLE_PROJECT ? 'the whole project' : roots.join(', ')
        return after === before ? [] : [{ path, before, after, summary: `Map ${where} (saved in ${CONFIG_FILE})` }]
    }

    private get claudeSkillsDir(): string {
        return join(process.env.CLAUDE_CONFIG_DIR ?? join(this.paths.homeDir, '.claude'), 'skills')
    }

    private get sharedSkillsDir(): string {
        return join(this.paths.homeDir, '.agents', 'skills')
    }

    async planInstall(agents: AgentName[]): Promise<SetupStep[]> {
        const steps: SetupStep[] = []
        if (agents.includes(AgentName.Claude)) steps.push(...(await this.planClaude()), ...(await this.planSkills(this.claudeSkillsDir, 'Claude Code')))
        if (agents.includes(AgentName.Copilot)) steps.push(...(await this.planCopilot()))
        if (agents.includes(AgentName.Codex)) steps.push(await this.planSettings(this.codexHooksPath, { command: this.command(AgentName.Codex), events: CODEX_EVENTS, label: 'Codex', extra: { commandWindows: CODEX_WINDOWS_COMMAND } }))
        if (agents.includes(AgentName.Copilot) || agents.includes(AgentName.Codex)) steps.push(...(await this.planSkills(this.sharedSkillsDir, 'Copilot and Codex')))
        return changed(steps)
    }

    async planUninstall(): Promise<SetupStep[]> {
        const steps = [...(await this.unplanSettings(this.claudeSettingsPath)), ...(await this.unplanSettings(this.codexHooksPath)), ...(await this.unplanOldCommands())]
        const copilot = await this.repository.readText(this.copilotHooksPath)
        if (copilot?.includes(HOOK_SCRIPT)) steps.push({ path: this.copilotHooksPath, before: copilot, after: null, summary: `Remove ${this.label(this.copilotHooksPath)}` })
        steps.push(...(await this.unplanSkills(this.claudeSkillsDir)), ...(await this.unplanSkills(this.sharedSkillsDir)))
        return steps
    }

    async apply(steps: SetupStep[]): Promise<void> {
        for (const step of steps) {
            if (step.after === null) await this.repository.remove(step.path)
            else await this.repository.writeText(step.path, step.after)
        }
    }

    private async planSettings(path: string, { command, events, label, extra = {} }: SettingsHook): Promise<SetupStep> {
        const before = await this.repository.readText(path)
        const current = parseSettings(before, this.label(path))
        const after = toJson(withCodeSharkHooks(current, command, events, extra))
        const verb = hasCodeSharkHooks(current) ? 'Update' : 'Add'
        const count = events.tool.length + events.session.length
        return { path, before, after, summary: `${verb} the Code Shark hook on ${count} ${label} events in ${this.label(path)}` }
    }

    private async planClaude(): Promise<SetupStep[]> {
        return [await this.planSettings(this.claudeSettingsPath, { command: this.command(AgentName.Claude, this.paths.projectDir), events: CLAUDE_EVENTS, label: 'Claude Code' }), ...(await this.unplanOldCommands())]
    }

    private async planSkills(dir: string, label: string): Promise<SetupStep[]> {
        const steps: SetupStep[] = []
        for (const name of SKILL_NAMES) {
            const source = await this.repository.readText(join(this.paths.skillsDir, name, 'SKILL.md'))
            const target = join(dir, name, 'SKILL.md')
            const before = await this.repository.readText(target)
            if (source !== null) steps.push({ path: target, before, after: source, summary: `Add the shark-kickoff, shark-build and shark-review skills for ${label} in ${this.label(dir)}` })
        }
        return steps
    }

    private async unplanSkills(dir: string): Promise<SetupStep[]> {
        const steps: SetupStep[] = []
        for (const name of SKILL_NAMES) {
            const path = join(dir, name, 'SKILL.md')
            const before = await this.repository.readText(path)
            if (before?.includes(SKILL_MARKER)) steps.push({ path, before, after: null, summary: `Remove the Code Shark skills from ${this.label(dir)}` })
        }
        return steps
    }

    private async planCopilot(): Promise<SetupStep[]> {
        const before = await this.repository.readText(this.copilotHooksPath)
        const after = copilotHooksFile(this.command(AgentName.Copilot), COPILOT_EVENTS)
        return [{ path: this.copilotHooksPath, before, after, summary: `${before === null ? 'Add' : 'Update'} the Code Shark hook for GitHub Copilot in ${this.label(this.copilotHooksPath)}` }]
    }

    private async unplanSettings(path: string): Promise<SetupStep[]> {
        const before = await this.repository.readText(path)
        const current = parseSettings(before, this.label(path))
        if (!hasCodeSharkHooks(current)) return []
        return [{ path, before, after: toJson(withoutCodeSharkHooks(current)), summary: `Remove the Code Shark hook from ${this.label(path)}` }]
    }

    private async unplanOldCommands(): Promise<SetupStep[]> {
        const steps: SetupStep[] = []
        for (const file of OLD_COMMAND_FILES) {
            const path = join(this.paths.projectDir, '.claude', 'commands', file)
            const before = await this.repository.readText(path)
            if (before?.includes(SKILL_MARKER)) steps.push({ path, before, after: null, summary: 'Remove the old /shark-* commands from .claude/commands (the skills replace them)' })
        }
        return steps
    }
}
