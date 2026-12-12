import { LineSpan, PatchFile } from '@/src/features/hook/hook.types'

const FILE_HEADER = /^\*\*\* (Add|Update|Delete) File: (.+)$/

const KINDS = { Add: 'add', Update: 'update', Delete: 'delete' } as const

function startFile(line: string): PatchFile | null {
    const match = FILE_HEADER.exec(line)
    return match ? { kind: KINDS[match[1] as keyof typeof KINDS], path: match[2].trim(), hunks: [] } : null
}

function addLine(file: PatchFile, line: string): void {
    if (line.startsWith('@@') || !file.hunks.length) file.hunks.push([])
    if (line.startsWith('@@')) return
    if (line.startsWith('+') || line.startsWith(' ')) file.hunks[file.hunks.length - 1].push(line.slice(1))
}

export function parsePatch(patch: string): PatchFile[] {
    const files: PatchFile[] = []
    for (const line of patch.split('\n')) {
        const header = startFile(line)
        const current = files[files.length - 1]
        if (header) files.push(header)
        else if (line.startsWith('*** Move to: ') && current) current.path = line.slice('*** Move to: '.length).trim()
        else if (current && !line.startsWith('***')) addLine(current, line)
    }
    return files
}

export function findLines(fileText: string, wanted: string[]): LineSpan | null {
    const lines = fileText.split('\n')
    const block = wanted.length && !wanted[wanted.length - 1] ? wanted.slice(0, -1) : wanted
    if (!block.length) return null
    for (let start = 0; start + block.length <= lines.length; start += 1) {
        if (block.every((line, i) => lines[start + i] === line)) return { start: start + 1, count: block.length }
    }
    const at = fileText.indexOf(block.join('\n'))
    return at < 0 ? null : { start: fileText.slice(0, at).split('\n').length, count: block.length }
}
