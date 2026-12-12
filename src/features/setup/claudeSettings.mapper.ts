import { ClaudeSettings, HOOK_SCRIPT, HookGroup, LEGACY_HOOK_SCRIPT, SESSION_EVENTS, TOOL_EVENTS } from '@/src/features/setup/setup.types'

function isOurs(command: string | undefined): boolean {
    return Boolean(command && (command.includes(HOOK_SCRIPT) || command.includes(LEGACY_HOOK_SCRIPT)))
}

function quote(path: string): string {
    return `"${path.replace(/(["\\$`])/g, '\\$1')}"`
}

export function hookCommand(nodePath: string, hookScript: string, projectDir: string): string {
    return `${quote(nodePath)} ${quote(hookScript)} --project ${quote(projectDir)}`
}

function withoutOurs(groups: HookGroup[]): HookGroup[] {
    return groups.map((group) => ({ ...group, hooks: group.hooks.filter((hook) => !isOurs(hook.command)) })).filter((group) => group.hooks.length)
}

function eventGroup(event: string, command: string): HookGroup {
    const hooks = [{ type: 'command', command }]
    return TOOL_EVENTS.includes(event) ? { matcher: '*', hooks } : { hooks }
}

export function withoutCodeSharkHooks(settings: ClaudeSettings): ClaudeSettings {
    if (!settings.hooks) return settings
    const hooks = Object.fromEntries(Object.entries(settings.hooks).map(([event, groups]) => [event, withoutOurs(groups)]).filter(([, groups]) => groups.length))
    const rest = Object.fromEntries(Object.entries(settings).filter(([key]) => key !== 'hooks'))
    return Object.keys(hooks).length ? { ...rest, hooks } : rest
}

export function withCodeSharkHooks(settings: ClaudeSettings, command: string): ClaudeSettings {
    const cleaned = withoutCodeSharkHooks(settings).hooks ?? {}
    const hooks = { ...cleaned }
    for (const event of [...SESSION_EVENTS, ...TOOL_EVENTS]) hooks[event] = [...(hooks[event] ?? []), eventGroup(event, command)]
    return { ...settings, hooks }
}

export function hasCodeSharkHooks(settings: ClaudeSettings): boolean {
    return Object.values(settings.hooks ?? {}).some((groups) => groups.some((group) => group.hooks.some((hook) => isOurs(hook.command))))
}
