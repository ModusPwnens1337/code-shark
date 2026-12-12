import { DirectoryEntry, OceanIndex } from '@/src/features/oceanMap/oceanMap.types'

export interface OceanMapRepository {
    listDirectory(relativePath: string): Promise<DirectoryEntry[]>
    listVisibleFiles(relativeRoot: string): Promise<string[] | null>
    isGitRepo(relativePath: string): Promise<boolean>
    fileSize(relativePath: string): Promise<number>
    readSource(relativePath: string): Promise<string>
    loadIndex(): Promise<OceanIndex | null>
    saveIndex(index: OceanIndex): Promise<void>
}
