import { PathProbe } from '@/src/features/project/project.types'
import { ReviewResult, TreasureMapResult } from '@/src/features/treasureMaps/treasureMaps.types'

export type CheckReport = { found: boolean; valid: boolean; lines: string[] }

function plural(count: number, noun: string): string {
    return `${count} ${noun}${count === 1 ? '' : 's'}`
}

export function checkMap(name: string, result: TreasureMapResult, exists: PathProbe): CheckReport {
    if (!result.ok) return { found: result.reason !== 'missing', valid: false, lines: result.reason === 'missing' ? [] : [`Map ${name}: ${result.detail}`] }
    const { map } = result
    const lines = [`Map ${name} is valid: ${plural(map.change.length, 'file')} to change, ${plural(map.create.length, 'file')} to create, ${plural(map.risks.length, 'risk')}.`]
    map.change.filter((entry) => !exists(entry.file)).forEach((entry) => lines.push(`  Warning: ${entry.file} is listed to change but does not exist. Check the path, or move it to create.`))
    map.create.filter((entry) => exists(entry.file)).forEach((entry) => lines.push(`  Note: ${entry.file} is listed to create but already exists.`))
    return { found: true, valid: true, lines }
}

export function checkReview(name: string, result: ReviewResult, exists: PathProbe): CheckReport {
    if (!result.ok) return { found: result.reason !== 'missing', valid: false, lines: result.reason === 'missing' ? [] : [`Review ${name}: ${result.detail}`] }
    const { review } = result
    const must = review.findings.filter((finding) => finding.severity === 'must').length
    const lines = [`Review ${name} is valid: ${plural(must, 'must-fix finding')}, ${plural(review.findings.length - must, 'nit')}.`]
    review.findings.filter((finding) => !exists(finding.file)).forEach((finding) => lines.push(`  Warning: ${finding.file} has a finding but does not exist. Check the path.`))
    return { found: true, valid: true, lines }
}
