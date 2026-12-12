import { dirname, join, resolve } from 'node:path'
import { CONFIG_FILE, PathProbe } from '@/src/features/project/project.types'

function ancestors(start: string): string[] {
    const folders = [resolve(start)]
    while (dirname(folders[folders.length - 1]) !== folders[folders.length - 1]) folders.push(dirname(folders[folders.length - 1]))
    return folders
}

export function findProjectRoot(start: string, exists: PathProbe): string {
    const folders = ancestors(start)
    return (
        folders.find((folder) => exists(join(folder, CONFIG_FILE))) ??
        folders.find((folder) => exists(join(folder, '.git'))) ??
        resolve(start)
    )
}
