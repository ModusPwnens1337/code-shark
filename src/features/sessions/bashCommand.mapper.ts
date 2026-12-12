import { resolve } from 'node:path'
import { toTarget } from '@/src/features/sessions/sharkTarget.mapper'
import { PathContext, SharkTarget } from '@/src/features/sessions/sessions.types'

const MAX_COMMAND_TARGETS = 5
const LEADING_CD = /^\s*cd\s+(['"]?)([^\s'"&;|]+)\1\s*(?:&&|;)/
const SEARCH_COMMAND = /^\s*(?:cd\s+\S+\s*(?:&&|;)\s*)?(?:grep|rg|ag|find|git(?:\s+-C\s+\S+)?\s+grep)\b/
const TOKEN_SPLIT = /[\s|;&()<>=]+/
const PATH_CHARS = /^[\w@./-]+$/

function leadingCd(command: string): string | null {
    return LEADING_CD.exec(command)?.[2] ?? null
}

function isPathToken(token: string, baseDir: string): boolean {
    if (!token.includes('/') || token.startsWith('-') || token.includes('//') || !PATH_CHARS.test(token)) return false
    if (token.startsWith('/')) return token.startsWith(`${baseDir}/`)
    const [first] = token.replace(/^\.\//, '').split('/')
    return first.length > 1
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
