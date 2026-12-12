export enum SymbolKind {
    Class = 'c',
    Function = 'f',
    Method = 'm',
    Template = 't',
    Style = 's',
}

export type OceanSymbol = [name: string, kind: SymbolKind, line: number, end?: number]

export type OceanFile = {
    n: string
    l: number
    s: OceanSymbol[]
}

export type OceanDirectory = {
    n: string
    c: OceanNode[]
}

export type OceanNode = OceanFile | OceanDirectory

export type OceanIndex = {
    base: string
    roots: string[]
    generatedAt: string
    files: number
    symbols: number
    ms: number
    tree: OceanDirectory
}

export type ExtractedSource = {
    lines: number
    symbols: OceanSymbol[]
}

export type DirectoryEntry = {
    name: string
    isDirectory: boolean
    isFile: boolean
}

export type SourceFile = {
    path: string
    lines: number
    text: string
}

export type FolderSurvey = {
    name: string
    isRepo: boolean
    sourceFiles: number
}

export type OceanMapConfig = {
    baseDir: string
    roots: string[]
    skip: string[]
}

export const SKIPPED_DIRECTORIES = [
    'node_modules',
    'vendor',
    'dist',
    'build',
    'coverage',
    '.git',
    '.worktrees',
    '.serverless',
    '.esbuild',
    'public',
    'Pods',
    'Carthage',
    'DerivedData',
    'target',
    'bin',
    'obj',
    '__pycache__',
    'venv',
]

export const SKIPPED_FILE_SUFFIXES = ['.min.js', '.d.ts']

export const MAX_SOURCE_BYTES = 1_500_000

export const MAX_SYMBOL_LINE_LENGTH = 400

export function isOceanDirectory(node: OceanNode): node is OceanDirectory {
    return 'c' in node
}
