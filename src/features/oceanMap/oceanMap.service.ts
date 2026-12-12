import { extname } from 'node:path'
import { OceanMapRepository } from '@/src/features/oceanMap/oceanMap.repository'
import { extractSymbols } from '@/src/features/oceanMap/symbols.mapper'
import {
    DirectoryEntry,
    FolderSurvey,
    MAX_SOURCE_BYTES,
    OceanDirectory,
    OceanFile,
    OceanIndex,
    OceanMapConfig,
    OceanNode,
    SKIPPED_DIRECTORIES,
    SKIPPED_FILE_SUFFIXES,
    SourceFile,
    isOceanDirectory,
} from '@/src/features/oceanMap/oceanMap.types'
import { SOURCE_EXTENSIONS } from '@/src/features/oceanMap/languages.types'
import { WHOLE_PROJECT } from '@/src/features/project/project.types'

function isSourceFile(name: string): boolean {
    return SOURCE_EXTENSIONS.includes(extname(name)) && !SKIPPED_FILE_SUFFIXES.some((suffix) => name.endsWith(suffix))
}

function childPath(parent: string, name: string): string {
    return parent ? `${parent}/${name}` : name
}

function isInRoot(path: string, roots: string[]): boolean {
    return roots.some((root) => root === WHOLE_PROJECT || path.startsWith(`${root}/`))
}

function rootPath(root: string): string {
    return root === WHOLE_PROJECT ? '' : root
}

function withFolders(files: string[]): Set<string> {
    const visible = new Set<string>()
    for (const file of files) {
        const segments = file.split('/')
        segments.forEach((_, i) => visible.add(segments.slice(0, i + 1).join('/')))
    }
    return visible
}

function countTree(node: OceanNode): { files: number; symbols: number } {
    if (!isOceanDirectory(node)) return { files: 1, symbols: node.s.length }
    return node.c
        .map(countTree)
        .reduce((total, count) => ({ files: total.files + count.files, symbols: total.symbols + count.symbols }), { files: 0, symbols: 0 })
}

export class OceanMapService {
    private readonly visible = new Map<string, Set<string>>()

    constructor(
        private readonly repository: OceanMapRepository,
        private readonly config: OceanMapConfig,
    ) {}

    isMappablePath(path: string): boolean {
        const segments = path.split('/')
        if (!isInRoot(path, this.config.roots)) return false
        if (segments.some((segment) => !segment || segment.startsWith('.'))) return false
        const folders = segments.slice(0, -1)
        if (folders.some((folder, i) => this.isSkippedDirectory(folders.slice(0, i + 1).join('/'), folder))) return false
        return isSourceFile(segments[segments.length - 1])
    }

    private isSkippedDirectory(relativePath: string, name: string): boolean {
        return SKIPPED_DIRECTORIES.includes(name) || this.config.skip.includes(relativePath)
    }

    async getIndex(rebuild = false): Promise<OceanIndex> {
        if (!rebuild) {
            const cached = await this.repository.loadIndex()
            if (cached) return cached
        }
        return this.buildIndex()
    }

    async getSourceFile(path: string): Promise<SourceFile | null> {
        if (!this.isMappablePath(path)) return null
        try {
            if ((await this.repository.fileSize(path)) > MAX_SOURCE_BYTES) return null
            const text = await this.repository.readSource(path)
            return { path, lines: text.split('\n').length, text }
        } catch {
            return null
        }
    }

    async buildIndex(): Promise<OceanIndex> {
        const started = Date.now()
        await this.loadVisibleFiles()
        const tree: OceanDirectory = { n: 'ocean', c: [] }
        for (const root of this.config.roots) {
            const node = await this.walkDirectory(rootPath(root))
            if (node && root === WHOLE_PROJECT) tree.c.push(...node.c)
            else if (node) tree.c.push(node)
        }
        const { files, symbols } = countTree(tree)
        const index: OceanIndex = {
            base: this.config.baseDir,
            roots: this.config.roots,
            generatedAt: new Date().toISOString(),
            files,
            symbols,
            ms: Date.now() - started,
            tree,
        }
        await this.repository.saveIndex(index)
        return index
    }

    private async loadVisibleFiles(): Promise<void> {
        this.visible.clear()
        for (const root of this.config.roots.map(rootPath)) {
            const files = await this.repository.listVisibleFiles(root)
            if (files) this.visible.set(root, withFolders(files))
        }
    }

    async surveyFolders(): Promise<FolderSurvey[]> {
        this.visible.clear()
        const files = await this.repository.listVisibleFiles('')
        if (files) this.visible.set('', withFolders(files))
        const entries = (await this.repository.listDirectory('')).filter((entry) => entry.isDirectory && !entry.name.startsWith('.'))
        const surveys: FolderSurvey[] = []
        for (const { name } of entries.sort((a, b) => a.name.localeCompare(b.name))) {
            if (SKIPPED_DIRECTORIES.includes(name)) continue
            const isRepo = (await this.repository.isGitRepo(name)) && (await this.adoptNestedRepo(name))
            const sourceFiles = isRepo || !this.isHidden(name) ? await this.countSourceFiles(name) : 0
            if (sourceFiles) surveys.push({ name, isRepo, sourceFiles })
        }
        return surveys
    }

    private async countSourceFiles(relativePath: string): Promise<number> {
        let count = 0
        for (const entry of await this.repository.listDirectory(relativePath)) {
            const path = childPath(relativePath, entry.name)
            if (entry.name.startsWith('.')) continue
            if (entry.isDirectory && !this.isSkippedDirectory(path, entry.name) && ((await this.adoptNestedRepo(path)) || !this.isHidden(path))) count += await this.countSourceFiles(path)
            else if (entry.isFile && isSourceFile(entry.name) && !this.isHidden(path)) count += 1
        }
        return count
    }

    private isHidden(relativePath: string): boolean {
        const repos = [...this.visible.keys()].filter((repo) => !repo || relativePath.startsWith(`${repo}/`))
        const nearest = repos.sort((a, b) => b.length - a.length)[0]
        return nearest !== undefined && !this.visible.get(nearest)?.has(relativePath)
    }

    private async adoptNestedRepo(relativePath: string): Promise<boolean> {
        if (this.visible.has(relativePath)) return true
        if (!(await this.repository.isGitRepo(relativePath))) return false
        const files = await this.repository.listVisibleFiles(relativePath)
        if (files) this.visible.set(relativePath, withFolders(files))
        return true
    }

    private async readDirectory(relativePath: string, name: string): Promise<OceanDirectory | null> {
        if (this.isSkippedDirectory(relativePath, name)) return null
        if (!(await this.adoptNestedRepo(relativePath)) && this.isHidden(relativePath)) return null
        return this.walkDirectory(relativePath)
    }

    private async walkDirectory(relativePath: string): Promise<OceanDirectory | null> {
        const entries = (await this.repository.listDirectory(relativePath)).sort((a, b) => a.name.localeCompare(b.name))
        const children: OceanNode[] = []
        for (const entry of entries) {
            const child = await this.readEntry(childPath(relativePath, entry.name), entry)
            if (child) children.push(child)
        }
        if (!children.length) return null
        const name = relativePath.split('/').pop() ?? relativePath
        const only = children[0]
        if (children.length === 1 && isOceanDirectory(only) && relativePath.includes('/')) return { n: `${name}/${only.n}`, c: only.c }
        return { n: name, c: children }
    }

    private async readEntry(relativePath: string, entry: DirectoryEntry): Promise<OceanNode | null> {
        if (entry.name.startsWith('.')) return null
        if (entry.isDirectory) return this.readDirectory(relativePath, entry.name)
        if (!entry.isFile || this.isHidden(relativePath) || !isSourceFile(entry.name)) return null
        if ((await this.repository.fileSize(relativePath)) > MAX_SOURCE_BYTES) return null
        const { lines, symbols } = extractSymbols(await this.repository.readSource(relativePath), extname(entry.name))
        const file: OceanFile = { n: entry.name, l: lines, s: symbols }
        return file
    }
}
