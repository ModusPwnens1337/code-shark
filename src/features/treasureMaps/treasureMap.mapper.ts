import { isAbsolute, normalize, relative } from 'node:path'
import { ReviewFile, TreasureMapFile } from '@/src/features/treasureMaps/treasureMaps.schema'
import { Review, TreasureMap } from '@/src/features/treasureMaps/treasureMaps.types'
import { toPosixPath } from '@/src/utility/posixPath.utility'

export function toSandboxPath(file: string, baseDir: string): string {
    const clean = normalize(file.trim())
    const fromBase = isAbsolute(clean) ? relative(baseDir, clean) : clean
    return toPosixPath(fromBase).replace(/^\.\//, '').replace(/\/$/, '')
}

export function toTreasureMap(name: string, file: TreasureMapFile, baseDir: string): TreasureMap {
    const entry = ({ file: path, why }: { file: string; why: string }) => ({ file: toSandboxPath(path, baseDir), why })
    return {
        name,
        title: file.title,
        summary: file.summary,
        change: file.change.map(entry),
        create: file.create.map(entry),
        risks: file.risks.map((risk) => ({ text: risk.text, file: risk.file === null ? null : toSandboxPath(risk.file, baseDir) })),
    }
}

export function toReview(name: string, file: ReviewFile, baseDir: string): Review {
    return {
        name,
        title: file.title,
        findings: file.findings.map((finding) => ({ ...finding, file: toSandboxPath(finding.file, baseDir), line: finding.line ?? null })),
    }
}
