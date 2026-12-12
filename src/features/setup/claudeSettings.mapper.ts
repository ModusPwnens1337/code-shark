import { ClaudeSettings, HOOK_SCRIPT, HookEvents, HookGroup, LEGACY_HOOK_SCRIPT, CLAUDE_EVENTS } from '@/src/features/setup/setup.types'

function isOurs(command: string | undefined): boolean {
    return Boolean(command && (command.includes(HOOK_SCRIPT) || command.includes(LEGACY_HOOK_SCRIPT)))
}

function quote(path: string): string {
    return `"${path.replace(/(["\\$`])/g, '\\$1')}"`
}

export function hookCommand(nodePath: string, hookScript: string, agent: string, projectDir?: string): string {
    const project = projectDir ? ` --project ${quote(projectDir)}` : ''
    return `${quote(nodePath)} "${hookScript.replace(/(["\\`])/g, '\\$1')}" --agent ${agent}${project}`
}

function withoutOurs(groups: HookGroup[]): HookGroup[] {
    return groups.map((group) => ({ ...group, hooks: group.hooks.filter((hook) => !isOurs(hook.command)) })).filter((group) => group.hooks.length)
}

function eventGroup(event: string, command: string, events: HookEvents): HookGroup {
    const hooks = [{ type: 'command', command }]
    return events.tool.includes(event) ? { matcher: '*', hooks } : { hooks }
}

export function withoutCodeSharkHooks(settings: ClaudeSettings): ClaudeSettings {
    if (!settings.hooks) return settings
    const hooks = Object.fromEntries(Object.entries(settings.hooks).map(([event, groups]) => [event, withoutOurs(groups)]).filter(([, groups]) => groups.length))
    const rest = Object.fromEntries(Object.entries(settings).filter(([key]) => key !== 'hooks'))
    return Object.keys(hooks).length ? { ...rest, hooks } : rest
}

export function withCodeSharkHooks(settings: ClaudeSettings, command: string, events: HookEvents = CLAUDE_EVENTS): ClaudeSettings {
    const cleaned = withoutCodeSharkHooks(settings).hooks ?? {}
    const hooks = { ...cleaned }
    for (const event of [...events.session, ...events.tool]) hooks[event] = [...(hooks[event] ?? []), eventGroup(event, command, events)]
    return { ...settings, hooks }
}

export function hasCodeSharkHooks(settings: ClaudeSettings): boolean {
    return Object.values(settings.hooks ?? {}).some((groups) => groups.some((group) => group.hooks.some((hook) => isOurs(hook.command))))
}

export function copilotHooksFile(command: string, events: string[]): string {
    const hooks = Object.fromEntries(events.map((event) => [event, [{ type: 'command', bash: command, powershell: `& ${command}`, timeoutSec: 10 }]]))
    return `${JSON.stringify({ version: 1, hooks }, null, 2)}\n`
}
