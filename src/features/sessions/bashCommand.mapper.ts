import { isAbsolute, resolve } from 'node:path'
import { BashInputSchema, HookPayload } from '@/src/features/sessions/hookPayload.schema'
import { toTarget } from '@/src/features/sessions/sharkTarget.mapper'
import { PathContext, SharkTarget, ToolName } from '@/src/features/sessions/sessions.types'

const MAX_COMMAND_TARGETS = 5
const LEADING_CD = /^\s*cd\s+(['"]?)([^\s'"&;|]+)\1\s*(?:&&|;)/
const SEARCH_COMMAND = /^\s*(?:cd\s+\S+\s*(?:&&|;)\s*)?(?:grep|rg|ag|find|git(?:\s+-C\s+\S+)?\s+grep)\b/
const TOKEN_SPLIT = /[\s|;&()<>=]+/
const PATH_CHARS = /^[\w@./-]+$/
const HEREDOC = /<<-?\s*(['"]?)(\w+)\1[^\n]*\n(?:[\s\S]*?\n)?\s*\2(?!\w)/g
const CLOSED_SUBSHELL = /\([^()]*\)/g
const FOLDER_CHANGE = /(?:^|[;&|(])[ \t]*cd[ \t]+(?:"(?<double>[^"]+)"|'(?<single>[^']+)'|(?<bare>(?:\\.|[^\s'"\\;&|()])+))/gm
const SHELL_ONLY_PATH = /^[~-]|[$`]/
const DRIVE = /^[a-z]:/i

function leadingCd(command: string): string | null {
    return LEADING_CD.exec(command)?.[2] ?? null
}

function isPathToken(token: string, baseDir: string): boolean {
    if (!token.includes('/') || token.startsWith('-') || token.includes('//') || !PATH_CHARS.test(token)) return false
    if (token.startsWith('/')) return token.startsWith(`${baseDir}/`)
    const [first] = token.replace(/^\.\//, '').split('/')
    return first.length > 1
}

export function bashCommand(payload: HookPayload): string | null {
    if (payload.tool_name !== ToolName.Bash) return null
    const input = BashInputSchema.safeParse(payload.tool_input)
    return input.success ? input.data.command : null
}

function changedFolder(folder: string | null, match: RegExpMatchArray, cwd: string): string | null {
    const { double, single, bare } = match.groups ?? {}
    const path = double ?? single ?? bare.replace(/\\(.)/g, '$1')
    if (SHELL_ONLY_PATH.test(path) || (DRIVE.test(cwd) && path.startsWith('/'))) return null
    if (isAbsolute(path)) return path
    return folder && resolve(folder, path)
}

export function folderBefore(command: string, index: number, cwd: string): string {
    const before = command.slice(0, index).replace(HEREDOC, '').replace(CLOSED_SUBSHELL, '')
    return [...before.matchAll(FOLDER_CHANGE)].reduce<string | null>((folder, match) => changedFolder(folder, match, cwd), null) ?? cwd
}

export function isSearchCommand(command: string): boolean {
    return SEARCH_COMMAND.test(command)
}

export function commandTargets(command: string, context: PathContext): SharkTarget[] {
    const cd = leadingCd(command)
    const cwd = cd ? resolve(context.cwd, cd) : context.cwd
    const rest = cd ? command.replace(LEADING_CD, '') : command
    const tokens = rest.split(TOKEN_SPLIT).map((token) => token.replace(/^['"]+|['"]+$/g, ''))
    const paths = [...new Set(tokens.filter((token) => isPathToken(token, context.baseDir)))].slice(0, MAX_COMMAND_TARGETS)
    const targets = paths.map((path) => toTarget(path, { baseDir: context.baseDir, cwd }))
    if (!targets.length && cd) return [toTarget(cwd, context)]
    return targets
}
