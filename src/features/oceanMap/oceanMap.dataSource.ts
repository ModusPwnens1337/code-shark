import { execFile } from 'node:child_process'
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { OceanIndexSchema } from '@/src/features/oceanMap/oceanMap.schema'
import { OceanMapRepository } from '@/src/features/oceanMap/oceanMap.repository'
import { DirectoryEntry, OceanIndex } from '@/src/features/oceanMap/oceanMap.types'

const GIT_OUTPUT_LIMIT = 64 * 1024 * 1024

export class OceanMapDataSource implements OceanMapRepository {
    private static instance: OceanMapDataSource | null = null

    private cachedIndex: OceanIndex | null = null

    constructor(
        private readonly baseDir: string,
        private readonly indexFile: string,
    ) {}

    static getInstance(baseDir: string, indexFile: string): OceanMapDataSource {
        OceanMapDataSource.instance ??= new OceanMapDataSource(baseDir, indexFile)
        return OceanMapDataSource.instance
    }

    async listDirectory(relativePath: string): Promise<DirectoryEntry[]> {
        try {
            const entries = await readdir(join(this.baseDir, relativePath), { withFileTypes: true })
            return entries.map((entry) => ({ name: entry.name, isDirectory: entry.isDirectory(), isFile: entry.isFile() }))
        } catch {
            return []
        }
    }

    listVisibleFiles(relativeRoot: string): Promise<string[] | null> {
        const args = ['ls-files', '--cached', '--others', '--exclude-standard', '-z']
        return new Promise((done) => {
            execFile('git', args, { cwd: join(this.baseDir, relativeRoot), maxBuffer: GIT_OUTPUT_LIMIT }, (error, stdout) => {
                if (error) done(null)
                else done(stdout.split('\0').filter(Boolean).map((file) => (relativeRoot ? `${relativeRoot}/${file}` : file)))
            })
        })
    }

    async isGitRepo(relativePath: string): Promise<boolean> {
        return stat(join(this.baseDir, relativePath, '.git')).then(
            () => true,
            () => false,
        )
    }

    async fileSize(relativePath: string): Promise<number> {
        return (await stat(join(this.baseDir, relativePath))).size
    }

    async readSource(relativePath: string): Promise<string> {
        return readFile(join(this.baseDir, relativePath), 'utf8')
    }

    async loadIndex(): Promise<OceanIndex | null> {
        if (this.cachedIndex) return this.cachedIndex
        try {
            this.cachedIndex = OceanIndexSchema.parse(JSON.parse(await readFile(this.indexFile, 'utf8')))
        } catch {
            this.cachedIndex = null
        }
        return this.cachedIndex
    }

    async saveIndex(index: OceanIndex): Promise<void> {
        await mkdir(dirname(this.indexFile), { recursive: true })
        await writeFile(this.indexFile, JSON.stringify(index))
        this.cachedIndex = index
    }
}
