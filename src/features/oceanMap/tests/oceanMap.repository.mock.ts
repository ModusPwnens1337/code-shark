import { OceanMapRepository } from '@/src/features/oceanMap/oceanMap.repository'
import { DirectoryEntry, OceanIndex } from '@/src/features/oceanMap/oceanMap.types'

export class MockOceanMapRepository implements OceanMapRepository {
    savedIndex: OceanIndex | null = null

    constructor(
        private readonly files: Record<string, string>,
        private readonly sizes: Record<string, number> = {},
        private readonly visibleFiles: string[] | null = null,
        private readonly nestedRepos: Record<string, string[]> = {},
    ) {}

    async listVisibleFiles(relativeRoot: string): Promise<string[] | null> {
        if (this.nestedRepos[relativeRoot]) return this.nestedRepos[relativeRoot]
        return this.visibleFiles?.filter((file) => !relativeRoot || file.startsWith(`${relativeRoot}/`)) ?? null
    }

    async isGitRepo(relativePath: string): Promise<boolean> {
        return relativePath in this.nestedRepos
    }

    async listDirectory(relativePath: string): Promise<DirectoryEntry[]> {
        const prefix = relativePath ? `${relativePath}/` : ''
        const names = new Map<string, boolean>()
        for (const path of Object.keys(this.files)) {
            if (!path.startsWith(prefix)) continue
            const [name, ...rest] = path.slice(prefix.length).split('/')
            names.set(name, rest.length > 0 || names.get(name) === true)
        }
        return [...names].map(([name, isDirectory]) => ({ name, isDirectory, isFile: !isDirectory }))
    }

    async fileSize(relativePath: string): Promise<number> {
        return this.sizes[relativePath] ?? this.files[relativePath].length
    }

    async readSource(relativePath: string): Promise<string> {
        return this.files[relativePath]
    }

    async loadIndex(): Promise<OceanIndex | null> {
        return this.savedIndex
    }

    async saveIndex(index: OceanIndex): Promise<void> {
        this.savedIndex = index
    }
}
