import CUES_SCRIPT from '@/src/features/site/seaCues.browser.mjs'
import { loadBrowserModule } from '@/src/features/site/tests/browserModule.mock'

type Node = {
    path: string
    kind: string
    x: number
    y: number
    r: number
    depth: number
    data: { n?: string; line?: number; end?: number }
    children?: Node[]
    pulseAt?: number
    visitedAt?: number
    editedAt?: number
    planted?: boolean
    color?: string
}
type Target = { path: string; outside: boolean; line: number | null; endLine: number | null }
type Hit = { node: Node; target: Target }
type Cue = { type: string; node?: Node; from?: Node; to?: Node }
type Ocean = { files: Map<string, Node>; dirs: Map<string, Node> }
type CuesModule = {
    cuesFor(event: { kind: string; tool: string; toolUseId: string }, hits: Hit[], ocean: Ocean, searches: Map<string, Node>, t: number): Cue[]
    pulseTarget(node: Node, target: Target, t: number, visit?: boolean): Node[]
}

const { cuesFor, pulseTarget } = loadBrowserModule<CuesModule>(CUES_SCRIPT, ['cuesFor', 'pulseTarget'], {
    hash: () => 0,
    colorForFile: (name: string) => (name.endsWith('.vue') ? 'green' : 'other'),
})

function target(path: string, line: number | null = null, endLine: number | null = null): Target {
    return { path, outside: false, line, endLine }
}

function buildOcean() {
    const coral = (line: number, end: number): Node => ({ path: `web/a.php:${line}`, kind: 'sym', x: 0, y: 0, r: 1, depth: 3, data: { line, end } })
    const dir: Node = { path: 'web/ui/src/pages', kind: 'dir', x: 100, y: 200, r: 50, depth: 1, data: { n: 'pages' }, children: [] }
    const file: Node = { path: 'web/a.php', kind: 'file', x: 0, y: 0, r: 5, depth: 2, data: { n: 'a.php' }, children: [coral(1, 9), coral(10, 30)] }
    const ocean: Ocean = { files: new Map([[file.path, file]]), dirs: new Map([[dir.path, dir]]) }
    return { ocean, dir, file }
}

describe('cuesFor', () => {
    test('pings sonar across the searched folder, then echoes back from each match', () => {
        const { ocean, dir, file } = buildOcean()
        const searches = new Map<string, Node>()

        const start = cuesFor({ kind: 'toolStart', tool: 'Grep', toolUseId: 'g1' }, [{ node: dir, target: target(dir.path) }], ocean, searches, 1)
        const end = cuesFor({ kind: 'toolEnd', tool: 'Grep', toolUseId: 'g1' }, [{ node: file, target: target(file.path) }], ocean, searches, 2)

        expect(start).toEqual([{ type: 'sonar', node: dir }])
        expect(end).toEqual([{ type: 'echo', from: dir, to: file }])
        expect(searches.size).toBe(0)
    })

    test('sweeps the folder for a Glob', () => {
        const { ocean, dir } = buildOcean()

        const cues = cuesFor({ kind: 'toolStart', tool: 'Glob', toolUseId: 'g2' }, [{ node: dir, target: target(dir.path) }], ocean, new Map(), 1)

        expect(cues).toEqual([{ type: 'sweep', node: dir }])
    })

    test('grows the corals an Edit changed and keeps the reef marked as edited', () => {
        const { ocean, file } = buildOcean()

        const cues = cuesFor({ kind: 'toolEnd', tool: 'Edit', toolUseId: 'e1' }, [{ node: file, target: target(file.path, 12, 14) }], ocean, new Map(), 5)

        expect(cues).toEqual([{ type: 'sparkle', node: file }])
        expect(file.editedAt).toBe(5)
        expect(file.children?.map((coral) => coral.editedAt)).toEqual([undefined, 5])
    })

    test('plants a new reef in its folder when Claude writes a file the map has never seen', () => {
        const { ocean, dir } = buildOcean()
        const path = 'web/ui/src/pages/profile/PetProfile.vue'

        const [cue] = cuesFor({ kind: 'toolEnd', tool: 'Write', toolUseId: 'w1' }, [{ node: dir, target: target(path) }], ocean, new Map(), 7)

        const reef = ocean.files.get(path)
        expect(cue).toEqual({ type: 'sparkle', node: reef })
        expect(reef).toMatchObject({ kind: 'file', planted: true, color: 'green', parent: dir, editedAt: 7, data: { n: 'PetProfile.vue' } })
        expect(dir.children).toContain(reef)
        expect(Math.hypot((reef?.x ?? 0) - dir.x, (reef?.y ?? 0) - dir.y)).toBeLessThan(dir.r)
    })

    test('reuses a planted reef when the same new file is written again', () => {
        const { ocean, dir } = buildOcean()
        const path = 'web/ui/src/pages/profile/PetProfile.vue'
        cuesFor({ kind: 'toolEnd', tool: 'Write', toolUseId: 'w1' }, [{ node: dir, target: target(path) }], ocean, new Map(), 7)

        cuesFor({ kind: 'toolEnd', tool: 'Write', toolUseId: 'w2' }, [{ node: dir, target: target(path) }], ocean, new Map(), 8)

        expect(dir.children?.filter((child) => child.path === path)).toHaveLength(1)
    })

    test('has nothing to add for a Read', () => {
        const { ocean, file } = buildOcean()

        expect(cuesFor({ kind: 'toolStart', tool: 'Read', toolUseId: 'r1' }, [{ node: file, target: target(file.path) }], ocean, new Map(), 1)).toEqual([])
    })
})

describe('shoreShell', () => {
    const { shoreShell } = loadBrowserModule<{ shoreShell(ocean: Ocean & { root?: Node }, path: string): Node | null }>(
        CUES_SCRIPT,
        ['shoreShell', 'shoreName'],
        {
            hash: () => 500,
            colorForFile: () => 'other',
        },
    )

    test('gives each top-level folder outside the map one shell on the shore at the top of the ocean', () => {
        const root: Node = { path: '', kind: 'dir', x: 0, y: 0, r: 1000, depth: 0, data: {}, children: [] }
        const ocean = { root, files: new Map<string, Node>(), dirs: new Map<string, Node>() }

        const shell = shoreShell(ocean, 'code-shark/src/features/site/main.browser.mjs')
        const sameFolder = shoreShell(ocean, 'code-shark/package.json')
        const outside = shoreShell(ocean, '/tmp/scratch/notes.md')

        expect(sameFolder).toBe(shell)
        expect(shell).toMatchObject({ shell: true, kind: 'file', path: 'shore:code-shark', data: { n: 'code-shark' } })
        expect(outside).toMatchObject({ path: 'shore:scratchpad' })
        expect(shell?.x).toBeCloseTo(0)
        expect(shell?.y).toBeCloseTo(-950)
        expect(root.children).toEqual([shell, outside])
    })
})

describe('shoreName', () => {
    const { shoreName, noteShellVisit } = loadBrowserModule<{
        shoreName(path: string): string
        noteShellVisit(shell: { touched?: Map<string, number>; lastFile?: string; lastAt?: number }, path: string, t: number): void
    }>(CUES_SCRIPT, ['shoreName', 'noteShellVisit'], { hash: () => 0, colorForFile: () => 'other' })

    test.each([
        ['.claude/memory/prefer-short-names.md', 'memory'],
        ['.claude/skills/db-migrate/SKILL.md', 'skills'],
        ['.claude/settings.local.json', '.claude'],
        ['plans/code-shark.md', 'plans'],
        ['code-shark/src/main.ts', 'code-shark'],
        ['/tmp/claude-1000/scratchpad/shot.cjs', 'scratchpad'],
        ['/home/vscode/.claude/projects/session.jsonl', "Claude's notes"],
        ['/etc/hosts', 'outside the project'],
        ['/Users/dev/.codex/sessions/a.jsonl', "Codex's notes"],
        ['C:/Users/dev/.claude/projects/a.jsonl', "Claude's notes"],
        ['C:/Users/dev/AppData/Local/Temp/x.md', 'scratchpad'],
        ['D:/other/project/a.ts', 'outside the project'],
        ['mcp:Linear/get task', 'Linear'],
    ])('puts %s on the %s shell', (path, name) => {
        expect(shoreName(path)).toBe(name)
    })

    test('remembers which files a shell was visited for, and the latest one', () => {
        const shell: { touched?: Map<string, number>; lastFile?: string; lastAt?: number } = {}

        noteShellVisit(shell, '.claude/memory/a.md', 1)
        noteShellVisit(shell, '.claude/memory/b.md', 2)
        noteShellVisit(shell, '.claude/memory/a.md', 3)

        expect([...(shell.touched ?? [])]).toEqual([
            ['a.md', 2],
            ['b.md', 1],
        ])
        expect(shell).toMatchObject({ lastFile: 'a.md', lastAt: 3 })
    })
})

describe('pulseTarget', () => {
    test('does not count a search match as a visit', () => {
        const { file } = buildOcean()

        pulseTarget(file, target(file.path), 3, false)

        expect(file.pulseAt).toBe(3)
        expect(file.visitedAt).toBeUndefined()
    })
})
