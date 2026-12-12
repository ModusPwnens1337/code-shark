export const CONFIG_FILE = '.codeshark.json'

export const DATA_FOLDER = '.codeshark'

export const WHOLE_PROJECT = '.'

export const DEFAULT_PORT = 7777

export type ProjectFile = {
    roots: string[]
    skip: string[]
    port: number
    plansFolder?: string
    process?: { kickoff?: string; review?: string }
}

export type ProjectConfig = ProjectFile & {
    baseDir: string
    dataDir: string
}

export type PathProbe = (path: string) => boolean
