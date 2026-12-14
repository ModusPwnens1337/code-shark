import { isAbsolute, relative, resolve } from 'node:path'
import { PathContext, SharkTarget } from '@/src/features/sessions/sessions.types'
import { toPosixPath } from '@/src/utility/posixPath.utility'

export function toTarget(rawPath: string, context: PathContext, line: number | null = null, endLine: number | null = null): SharkTarget {
    const absolute = isAbsolute(rawPath) ? rawPath : resolve(context.cwd, rawPath)
    const fromBase = relative(context.baseDir, absolute)
    const outside = fromBase.startsWith('..') || isAbsolute(fromBase)
    return { path: toPosixPath(outside ? absolute : fromBase), outside, line, endLine }
}
