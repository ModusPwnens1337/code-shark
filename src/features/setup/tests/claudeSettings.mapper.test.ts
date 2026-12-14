import { hasCodeSharkHooks, hookCommand, withCodeSharkHooks, withoutCodeSharkHooks } from '@/src/features/setup/claudeSettings.mapper'
import { ClaudeSettings } from '@/src/features/setup/setup.types'

const COMMAND = hookCommand({ nodePath: 'node', hookScript: '/opt/codeshark/dist/codeshark-hook.js', agent: 'claude', projectDir: '/work/petshop' })

const OTHER_HOOK = { type: 'command', command: 'npm run lint' }

describe('hookCommand', () => {
    test('quotes the project so spaces and shell characters stay literal, but lets $HOME in the hook path expand', () => {
        expect(hookCommand({ nodePath: 'node', hookScript: '$HOME/.codeshark/codeshark-hook.js', agent: 'claude', projectDir: '/work/$x "pets"' })).toBe(
            'node "$HOME/.codeshark/codeshark-hook.js" --agent claude --project "/work/\\$x \\"pets\\""',
        )
    })

    test('quotes a node path that is not a bare command', () => {
        expect(hookCommand({ nodePath: '/opt/node 24/bin/node', hookScript: '/h.js', agent: 'codex' })).toBe('"/opt/node 24/bin/node" "/h.js" --agent codex')
    })

    test('on Windows uses forward slashes and no backslash escapes, which cmd, PowerShell and bash all accept', () => {
        expect(hookCommand({ nodePath: 'node', hookScript: 'C:/Users/dev/.codeshark/codeshark-hook.js', agent: 'claude', projectDir: 'C:\\work\\pet shop', windows: true })).toBe(
            'node "C:/Users/dev/.codeshark/codeshark-hook.js" --agent claude --project "C:/work/pet shop"',
        )
    })
})

describe('withCodeSharkHooks', () => {
    test('adds the hook to every event Code Shark needs, matching all tools on tool events', () => {
        const settings = withCodeSharkHooks({}, COMMAND)

        expect(Object.keys(settings.hooks ?? {}).sort()).toEqual(['PostToolUse', 'PostToolUseFailure', 'PreToolUse', 'SessionStart', 'Stop', 'SubagentStop', 'UserPromptSubmit'])
        expect(settings.hooks?.PreToolUse).toEqual([{ matcher: '*', hooks: [{ type: 'command', command: COMMAND }] }])
        expect(settings.hooks?.Stop).toEqual([{ hooks: [{ type: 'command', command: COMMAND }] }])
    })

    test('keeps other settings and hooks, and replaces an older Code Shark hook instead of adding a second', () => {
        const existing: ClaudeSettings = {
            permissions: { allow: ['Bash(ls:*)'] },
            hooks: {
                PostToolUse: [
                    { matcher: 'Edit', hooks: [OTHER_HOOK] },
                    { matcher: '*', hooks: [{ type: 'command', command: '/Users/dev/sandbox/code-shark/plugin/hooks/emit.sh' }] },
                ],
            },
        }

        const settings = withCodeSharkHooks(existing, COMMAND)

        expect(settings.permissions).toEqual({ allow: ['Bash(ls:*)'] })
        expect(settings.hooks?.PostToolUse).toEqual([
            { matcher: 'Edit', hooks: [OTHER_HOOK] },
            { matcher: '*', hooks: [{ type: 'command', command: COMMAND }] },
        ])
    })

    test('running it twice changes nothing', () => {
        const once = withCodeSharkHooks({}, COMMAND)

        expect(withCodeSharkHooks(once, COMMAND)).toEqual(once)
    })
})

describe('withoutCodeSharkHooks', () => {
    test('removes only Code Shark hooks and drops events left empty', () => {
        const settings = withCodeSharkHooks({ hooks: { Stop: [{ hooks: [OTHER_HOOK] }] }, model: 'opus' }, COMMAND)

        expect(withoutCodeSharkHooks(settings)).toEqual({ model: 'opus', hooks: { Stop: [{ hooks: [OTHER_HOOK] }] } })
    })

    test('drops the hooks key when nothing else was there', () => {
        expect(withoutCodeSharkHooks(withCodeSharkHooks({ model: 'opus' }, COMMAND))).toEqual({ model: 'opus' })
    })
})

describe('hasCodeSharkHooks', () => {
    test('spots the new and the old hook but not others', () => {
        expect(hasCodeSharkHooks(withCodeSharkHooks({}, COMMAND))).toBe(true)
        expect(hasCodeSharkHooks({ hooks: { Stop: [{ hooks: [{ type: 'command', command: '/x/code-shark/plugin/hooks/emit.sh' }] }] } })).toBe(true)
        expect(hasCodeSharkHooks({ hooks: { Stop: [{ hooks: [OTHER_HOOK] }] } })).toBe(false)
    })
})
