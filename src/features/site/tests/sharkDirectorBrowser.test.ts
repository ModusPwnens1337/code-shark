import DIRECTOR_SCRIPT from '@/src/features/site/sharkDirector.browser.mjs'
import CUES_SCRIPT from '@/src/features/site/seaCues.browser.mjs'
import { loadBrowserModule } from '@/src/features/site/tests/browserModule.mock'

type Node = {
    path: string
    kind: string
    x: number
    y: number
    r: number
    data: { line?: number; end?: number }
    children?: Node[]
    pulseAt?: number
    visitedAt?: number
}
type Target = { path: string; outside: boolean; line: number | null; endLine: number | null }
type Event = {
    sessionId: string
    kind: string
    tool?: string | null
    toolUseId?: string | null
    agentId: string | null
    agentType?: string | null
    targets: Target[]
    spawnedAgentId: string | null
}
type Cue = { type: string; node?: Node; from?: Node; to?: Node }
type Director = {
    babies: Map<string, { shark: StubShark; leftAt: number | null }>
    focus: Node | null
    leadBaby: StubShark | null
    sessionId: string | null
    handle(event: Event, t: number): { accepted: boolean; node: Node | null; cues: Cue[] }
    removeFinishedBabies(t: number): void
}
type DirectorModule = {
    findNode(ocean: unknown, path: string): Node | null
    SharkDirector: new (ocean: unknown, shark: StubShark, pinnedSessionId?: string | null) => Director
}

class StubShark {
    angle = 0

    target: { x: number; y: number; r: number } | null = null

    constructor(
        public x = 0,
        public y = 0,
    ) {}

    swimTo(x: number, y: number, r: number) {
        this.target = { x, y, r }
    }
}

const cues = loadBrowserModule<Record<string, unknown>>(
    CUES_SCRIPT,
    ['SEARCH_TOOLS', 'isSearchEvent', 'cuesFor', 'pulseTarget', 'shoreShell', 'shoreName', 'noteShellVisit'],
    {
        hash: () => 0,
        colorForFile: () => '#fff',
    },
)
const { findNode, SharkDirector } = loadBrowserModule<DirectorModule>(DIRECTOR_SCRIPT, ['findNode', 'SharkDirector'], { Shark: StubShark, ...cues })

function symbol(line: number, end: number): Node {
    return { path: `web/a.php:${line}`, kind: 'sym', x: 0, y: 0, r: 1, data: { line, end } }
}

function buildOcean() {
    const file: Node = { path: 'web/app/a.php', kind: 'file', x: 10, y: 20, r: 5, data: {}, children: [symbol(1, 9), symbol(10, 30), symbol(31, 60)] }
    const dir: Node = { path: 'web/app', kind: 'dir', x: 0, y: 0, r: 50, data: {} }
    return { file, dir, ocean: { files: new Map([[file.path, file]]), dirs: new Map([[dir.path, dir]]) } }
}

function event(overrides: Partial<Event>): Event {
    return { sessionId: 's1', kind: 'toolStart', agentId: null, targets: [], spawnedAgentId: null, ...overrides }
}

function target(path: string, line: number | null = null, endLine: number | null = null): Target {
    return { path, outside: false, line, endLine }
}

describe('findNode', () => {
    test('finds a file, a folder, or the closest folder above a path the map lacks', () => {
        const { ocean, file, dir } = buildOcean()

        expect(findNode(ocean, 'web/app/a.php')).toBe(file)
        expect(findNode(ocean, 'web/app')).toBe(dir)
        expect(findNode(ocean, 'web/app/views/new.php')).toBe(dir)
        expect(findNode(ocean, 'plans/code-shark.md')).toBeNull()
    })
})

describe('SharkDirector', () => {
    test('sends the shark to the file being read and lights up the corals in the line range', () => {
        const { ocean, file } = buildOcean()
        const shark = new StubShark()
        const director = new SharkDirector(ocean, shark)

        const result = director.handle(event({ targets: [target(file.path, 12, 35)] }), 100)

        expect(result).toEqual({ accepted: true, node: file, cues: [] })
        expect(shark.target).toEqual({ x: 10, y: 20, r: 5 })
        expect(director.focus).toBe(file)
        expect(file.visitedAt).toBe(100)
        expect(file.children?.map((coral) => coral.pulseAt)).toEqual([undefined, 100, 100])
    })

    test.each([
        ['outside the project', { path: '/etc/hosts', outside: true, line: null, endLine: null }, 'outside the project'],
        ['in the scratchpad', { path: '/tmp/x.md', outside: true, line: null, endLine: null }, 'scratchpad'],
        ['in a folder the map leaves out', { path: 'code-shark/src/main.ts', outside: false, line: null, endLine: null }, 'code-shark'],
    ])('sends the shark to the shore for a file %s', (_, outsideTarget, shellName) => {
        const { ocean } = buildOcean()
        const root = { path: '', kind: 'dir', x: 0, y: 0, r: 1000, data: {}, children: [] }
        const shark = new StubShark()

        const result = new SharkDirector({ ...ocean, root }, shark).handle(event({ targets: [outsideTarget] }), 1)

        expect(result.node).toMatchObject({ shell: true, path: `shore:${shellName}`, data: { n: shellName } })
        expect(shark.target).toMatchObject({ x: result.node?.x, y: result.node?.y })
    })

    test('gives each subagent its own baby shark and leaves the main shark and focus alone', () => {
        const { ocean, file } = buildOcean()
        const shark = new StubShark()
        const director = new SharkDirector(ocean, shark)

        director.handle(event({ agentId: 'agent-1', agentType: 'Explore', targets: [target(file.path)] }), 1)

        expect(shark.target).toBeNull()
        expect(director.focus).toBeNull()
        expect(director.babies.get('agent-1')?.shark.target).toEqual({ x: 10, y: 20, r: 5 })
    })

    test('leads with the newest working baby shark until the main shark moves again', () => {
        const { ocean, file } = buildOcean()
        const director = new SharkDirector(ocean, new StubShark())
        director.handle(event({ targets: [target(file.path)] }), 1)
        director.handle(event({ agentId: 'agent-1', targets: [target(file.path)] }), 2)
        director.handle(event({ agentId: 'agent-2', targets: [target(file.path)] }), 3)

        const whileWaiting = director.leadBaby
        director.handle(event({ kind: 'subagentStop', agentId: 'agent-2' }), 4)
        const afterOneStops = director.leadBaby
        director.handle(event({ targets: [target(file.path)] }), 5)

        expect(whileWaiting).toBe(director.babies.get('agent-2')?.shark)
        expect(afterOneStops).toBe(director.babies.get('agent-1')?.shark)
        expect(director.leadBaby).toBeNull()
    })

    test('sends a baby shark home when its subagent stops, then lets it go', () => {
        const { ocean } = buildOcean()
        const director = new SharkDirector(ocean, new StubShark(7, 8))
        director.handle(event({ kind: 'toolEnd', spawnedAgentId: 'agent-1' }), 1)

        director.handle(event({ kind: 'subagentStop', agentId: 'agent-1' }), 2)
        const homeward = director.babies.get('agent-1')?.shark.target
        director.removeFinishedBabies(10)

        expect(homeward).toEqual({ x: 7, y: 8, r: 0 })
        expect(director.babies.size).toBe(0)
    })

    test('stays with the session it is following until another one gets a new task or this one goes quiet', () => {
        const { ocean } = buildOcean()
        const director = new SharkDirector(ocean, new StubShark())
        director.handle(event({ sessionId: 'a' }), 1)

        const otherBusy = director.handle(event({ sessionId: 'b' }), 2)
        const otherPrompt = director.handle(event({ sessionId: 'b', kind: 'prompt' }), 3)
        const firstAfterQuiet = director.handle(event({ sessionId: 'a' }), 100)

        expect([otherBusy.accepted, otherPrompt.accepted, firstAfterQuiet.accepted]).toEqual([false, true, true])
        expect(director.sessionId).toBe('a')
    })

    test('follows only the pinned session, even when another gets a new task or this one goes quiet', () => {
        const { ocean } = buildOcean()
        const director = new SharkDirector(ocean, new StubShark(), 'a')

        const otherFirst = director.handle(event({ sessionId: 'b' }), 1)
        const otherPrompt = director.handle(event({ sessionId: 'b', kind: 'prompt' }), 2)
        const pinned = director.handle(event({ sessionId: 'a' }), 3)
        const otherAfterQuiet = director.handle(event({ sessionId: 'b', kind: 'prompt' }), 100)

        expect([otherFirst.accepted, otherPrompt.accepted, pinned.accepted, otherAfterQuiet.accepted]).toEqual([false, false, true, false])
        expect(director.sessionId).toBe('a')
    })
})
