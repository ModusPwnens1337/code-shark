import { join, relative } from 'node:path'
import { hasCodeSharkHooks, hookCommand, withCodeSharkHooks, withoutCodeSharkHooks } from '@/src/features/setup/claudeSettings.mapper'
import { SetupRepository } from '@/src/features/setup/setup.repository'
import { COMMAND_FILES, ClaudeSettings, SetupStep } from '@/src/features/setup/setup.types'
import { CONFIG_FILE, WHOLE_PROJECT } from '@/src/features/project/project.types'

export type SetupPaths = {
    projectDir: string
    nodePath: string
    hookScript: string
    commandsDir: string
}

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

export class SetupService {
    constructor(
        private readonly repository: SetupRepository,
        private readonly paths: SetupPaths,
    ) {}

    private get settingsPath(): string {
        return join(this.paths.projectDir, '.claude', 'settings.local.json')
    }

    private commandPath(file: string): string {
        return join(this.paths.projectDir, '.claude', 'commands', file)
    }

    private label(path: string): string {
        return relative(this.paths.projectDir, path)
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

    async planInstall(): Promise<SetupStep[]> {
        const before = await this.repository.readText(this.settingsPath)
        const current = parseSettings(before, this.label(this.settingsPath))
        const after = toJson(withCodeSharkHooks(current, hookCommand(this.paths.nodePath, this.paths.hookScript, this.paths.projectDir)))
        const verb = hasCodeSharkHooks(current) ? 'Update' : 'Add'
        const steps: SetupStep[] = [{ path: this.settingsPath, before, after, summary: `${verb} the Code Shark hook on 7 Claude Code events in ${this.label(this.settingsPath)}` }]
        for (const file of COMMAND_FILES) {
            const source = await this.repository.readText(join(this.paths.commandsDir, file))
            const target = this.commandPath(file)
            const existing = await this.repository.readText(target)
            if (source !== null && existing !== source) steps.push({ path: target, before: existing, after: source, summary: `${existing === null ? 'Add' : 'Update'} the /${file.replace('.md', '')} command` })
        }
        return steps.filter((step) => step.before !== step.after)
    }

    async planUninstall(): Promise<SetupStep[]> {
        const before = await this.repository.readText(this.settingsPath)
        const current = parseSettings(before, this.label(this.settingsPath))
        const steps: SetupStep[] = []
        if (hasCodeSharkHooks(current)) steps.push({ path: this.settingsPath, before, after: toJson(withoutCodeSharkHooks(current)), summary: `Remove the Code Shark hook from ${this.label(this.settingsPath)}` })
        for (const file of COMMAND_FILES) {
            const source = await this.repository.readText(join(this.paths.commandsDir, file))
            const target = this.commandPath(file)
            const existing = await this.repository.readText(target)
            if (existing !== null && existing === source) steps.push({ path: target, before: existing, after: null, summary: `Remove the /${file.replace('.md', '')} command` })
        }
        return steps
    }

    async apply(steps: SetupStep[]): Promise<void> {
        for (const step of steps) {
            if (step.after === null) await this.repository.remove(step.path)
            else await this.repository.writeText(step.path, step.after)
        }
    }
}
