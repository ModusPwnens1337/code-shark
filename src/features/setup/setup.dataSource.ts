import { lstat, mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { SetupRepository } from '@/src/features/setup/setup.repository'

export class SetupDataSource implements SetupRepository {
    async readText(path: string): Promise<string | null> {
        try {
            return await readFile(path, 'utf8')
        } catch {
            return null
        }
    }

    async writeText(path: string, text: string): Promise<void> {
        await mkdir(dirname(path), { recursive: true })
        if ((await lstat(path).catch(() => null))?.isSymbolicLink()) await rm(path)
        await writeFile(path, text)
    }

    async remove(path: string): Promise<void> {
        await rm(path, { force: true })
        await rmdir(dirname(path)).catch(() => undefined)
    }
}
