import { toPosixPath } from '@/src/utility/posixPath.utility'
import { ClaudeSettings, HOOK_SCRIPT, HookEvents, HookGroup, LEGACY_HOOK_SCRIPT, CLAUDE_EVENTS } from '@/src/features/setup/setup.types'

function isOurs(command: string | undefined): boolean {
    return Boolean(command && (command.includes(HOOK_SCRIPT) || command.includes(LEGACY_HOOK_SCRIPT)))
}

function quote(path: string): string {
    return `"${path.replace(/(["\\$`])/g, '\\$1')}"`
}

function program(nodePath: string): string {
    return /^[\w.-]+$/.test(nodePath) ? nodePath : quote(nodePath)
}

export type HookCommandParts = { nodePath: string; hookScript: string; agent: string; projectDir?: string; windows?: boolean }

export function hookCommand({ nodePath, hookScript, agent, projectDir, windows = false }: HookCommandParts): string {
    const projectArg = windows ? `"${toPosixPath(projectDir ?? '')}"` : quote(projectDir ?? '')
    const project = projectDir ? ` --project ${projectArg}` : ''
    return `${program(nodePath)} "${hookScript.replace(/(["\\`])/g, '\\$1')}" --agent ${agent}${project}`
}

export const CODEX_WINDOWS_COMMAND = 'node "%USERPROFILE%/.codeshark/codeshark-hook.js" --agent codex'

function withoutOurs(groups: HookGroup[]): HookGroup[] {
    return groups.map((group) => ({ ...group, hooks: group.hooks.filter((hook) => !isOurs(hook.command)) })).filter((group) => group.hooks.length)
}

function eventGroup(event: string, command: string, events: HookEvents, extra: Record<string, string>): HookGroup {
    const hooks = [{ type: 'command', command, ...extra }]
    return events.tool.includes(event) ? { matcher: '*', hooks } : { hooks }
}

export function withoutCodeSharkHooks(settings: ClaudeSettings): ClaudeSettings {
    if (!settings.hooks) return settings
    const hooks = Object.fromEntries(Object.entries(settings.hooks).map(([event, groups]) => [event, withoutOurs(groups)]).filter(([, groups]) => groups.length))
    const rest = Object.fromEntries(Object.entries(settings).filter(([key]) => key !== 'hooks'))
    return Object.keys(hooks).length ? { ...rest, hooks } : rest
}

export function withCodeSharkHooks(settings: ClaudeSettings, command: string, events: HookEvents = CLAUDE_EVENTS, extra: Record<string, string> = {}): ClaudeSettings {
    const cleaned = withoutCodeSharkHooks(settings).hooks ?? {}
    const hooks = { ...cleaned }
    for (const event of [...events.session, ...events.tool]) hooks[event] = [...(hooks[event] ?? []), eventGroup(event, command, events, extra)]
    return { ...settings, hooks }
}

export function hasCodeSharkHooks(settings: ClaudeSettings): boolean {
    return Object.values(settings.hooks ?? {}).some((groups) => groups.some((group) => group.hooks.some((hook) => isOurs(hook.command))))
}

export function copilotHooksFile(command: string, events: string[]): string {
    const hooks = Object.fromEntries(events.map((event) => [event, [{ type: 'command', bash: command, powershell: `& ${command}`, timeoutSec: 10 }]]))
    return `${JSON.stringify({ version: 1, hooks }, null, 2)}\n`
}
