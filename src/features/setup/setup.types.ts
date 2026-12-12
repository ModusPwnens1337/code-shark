export const HOOK_SCRIPT = 'codeshark-hook.js'

export const LEGACY_HOOK_SCRIPT = 'code-shark/plugin/hooks/emit.sh'

export type HookEvents = { tool: string[]; session: string[] }

export const CLAUDE_EVENTS: HookEvents = {
    tool: ['PreToolUse', 'PostToolUse', 'PostToolUseFailure'],
    session: ['SessionStart', 'UserPromptSubmit', 'SubagentStop', 'Stop'],
}

export const CODEX_EVENTS: HookEvents = {
    tool: ['PreToolUse', 'PostToolUse'],
    session: ['SessionStart', 'UserPromptSubmit', 'SubagentStop', 'Stop'],
}

export const COPILOT_EVENTS = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'SubagentStop', 'Stop']

export const COPILOT_HOOKS_FILE = 'codeshark.json'

export const SKILL_NAMES = ['shark-kickoff', 'shark-build', 'shark-review']

export const OLD_COMMAND_FILES = ['shark-kickoff.md', 'shark-build.md', 'shark-review.md']

export const SKILL_MARKER = 'Code Shark'

export type HookCommand = { type: string; command?: string; [key: string]: unknown }

export type HookGroup = { matcher?: string; hooks: HookCommand[]; [key: string]: unknown }

export type ClaudeSettings = { hooks?: Record<string, HookGroup[]>; [key: string]: unknown }

export type SetupStep = { path: string; before: string | null; after: string | null; summary: string }
