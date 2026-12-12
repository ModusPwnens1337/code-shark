export const HOOK_SCRIPT = 'codeshark-hook.js'

export const LEGACY_HOOK_SCRIPT = 'code-shark/plugin/hooks/emit.sh'

export const TOOL_EVENTS = ['PreToolUse', 'PostToolUse', 'PostToolUseFailure']

export const SESSION_EVENTS = ['SessionStart', 'UserPromptSubmit', 'SubagentStop', 'Stop']

export const COMMAND_FILES = ['shark-kickoff.md', 'shark-build.md', 'shark-review.md']

export type HookCommand = { type: string; command?: string; [key: string]: unknown }

export type HookGroup = { matcher?: string; hooks: HookCommand[]; [key: string]: unknown }

export type ClaudeSettings = { hooks?: Record<string, HookGroup[]>; [key: string]: unknown }

export type SetupStep = { path: string; before: string | null; after: string | null; summary: string }
