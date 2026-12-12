import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const IGNORE_EVERYTHING = '*\n'

export function ensureDataFolder(dataDir: string, ...subfolders: string[]): string {
    const folder = join(dataDir, ...subfolders)
    mkdirSync(folder, { recursive: true })
    const ignore = join(dataDir, '.gitignore')
    if (!existsSync(ignore)) writeFileSync(ignore, IGNORE_EVERYTHING)
    return folder
}
