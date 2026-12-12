export interface SetupRepository {
    readText(path: string): Promise<string | null>
    writeText(path: string, text: string): Promise<void>
    remove(path: string): Promise<void>
}
