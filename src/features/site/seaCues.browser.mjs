import { hash } from './oceanLayout.browser.mjs'
import { colorForFile } from './languages.browser.mjs'

export const SEARCH_TOOLS = ['Grep', 'Glob']
export const EDIT_TOOLS = ['Edit', 'MultiEdit', 'Write']

export function isSearchEvent(event) {
    return Boolean(event.isSearch) || SEARCH_TOOLS.includes(event.tool)
}
const MAX_ECHOES = 30
const PLANTED_DISTANCE = 0.62
const MAX_PLANTED_RADIUS = 8

function overlaps(sym, target) {
    return sym.data.line <= (target.endLine ?? target.line) && sym.data.end >= target.line
}

function coralsIn(node, target) {
    if (node.kind !== 'file' || target.line === null || !node.children) return []
    return node.children.filter((sym) => overlaps(sym, target))
}

export function pulseTarget(node, target, t, visit = true) {
    node.pulseAt = t
    if (visit && node.kind === 'file') node.visitedAt = t
    const corals = coralsIn(node, target)
    for (const coral of corals) coral.pulseAt = t
    return corals
}

export function markEdited(node, target, t) {
    node.editedAt = t
    node.visitedAt = t
    for (const coral of coralsIn(node, target)) coral.editedAt = t
}

export function plantingSpot(dir, path) {
    const angle = (hash(path) % 628) / 100
    return {
        x: dir.x + Math.cos(angle) * dir.r * PLANTED_DISTANCE,
        y: dir.y + Math.sin(angle) * dir.r * PLANTED_DISTANCE,
        r: Math.min(dir.r * 0.12, MAX_PLANTED_RADIUS),
    }
}

export function plantReef(ocean, dir, path) {
    const existing = ocean.files.get(path)
    if (existing) return existing
    const name = path.split('/').pop()
    const seed = hash(path)
    const reef = {
        kind: 'file',
        planted: true,
        path,
        seed,
        parent: dir,
        depth: dir.depth + 1,
        data: { n: name, l: 0, s: [] },
        ext: name.split('.').pop(),
        color: colorForFile(name),
        ...plantingSpot(dir, path),
        fileCount: 1,
    }
    dir.children = [...(dir.children ?? []), reef]
    ocean.files.set(path, reef)
    return reef
}

const SHORE_ARC = 1.5
const SHORE_DISTANCE = 0.95
const SHELL_SIZE = 0.03
export const SHELL_COLOR = '#e9d8a6'
export const DOCK_COLOR = '#8fd3c7'
const MCP_PREFIX = 'mcp:'
const OUTSIDE_SANDBOX = 'outside the project'
const OUTSIDE_SHORES = [
    [/^\/tmp\/|^[A-Za-z]:\/.*\/Temp\//i, 'scratchpad'],
    [/^(?:[A-Za-z]:)?\/(home|Users)\/[^/]+\/\.claude\//i, "Claude's notes"],
    [/^(?:[A-Za-z]:)?\/(home|Users)\/[^/]+\/\.copilot\//i, "Copilot's notes"],
    [/^(?:[A-Za-z]:)?\/(home|Users)\/[^/]+\/\.codex\//i, "Codex's notes"],
]

function outsideShore(path) {
    return OUTSIDE_SHORES.find(([pattern]) => pattern.test(path))?.[1] ?? OUTSIDE_SANDBOX
}

export function shoreName(path) {
    if (path.startsWith(MCP_PREFIX)) return path.slice(MCP_PREFIX.length).split('/')[0]
    if (path.startsWith('/') || /^[A-Za-z]:\//.test(path)) return outsideShore(path)
    const [first, second, ...rest] = path.split('/')
    if (first === '.claude' && second && rest.length) return second
    return first
}

export function noteShellVisit(shell, path, t) {
    const file = path.split('/').pop()
    shell.touched ??= new Map()
    shell.touched.set(file, (shell.touched.get(file) ?? 0) + 1)
    shell.lastFile = file
    shell.lastAt = t
}

export function shoreShell(ocean, targetPath) {
    const name = shoreName(targetPath)
    const path = `shore:${name}`
    const existing = ocean.files.get(path)
    if (existing) return existing
    const { root } = ocean
    if (!root) return null
    const seed = hash(name)
    const angle = -Math.PI / 2 + ((seed % 1000) / 1000 - 0.5) * SHORE_ARC
    const shell = {
        kind: 'file',
        shell: true,
        path,
        seed,
        parent: root,
        depth: 1,
        data: { n: name, l: 0, s: [] },
        mcp: targetPath.startsWith(MCP_PREFIX),
        color: targetPath.startsWith(MCP_PREFIX) ? DOCK_COLOR : SHELL_COLOR,
        x: root.x + Math.cos(angle) * root.r * SHORE_DISTANCE,
        y: root.y + Math.sin(angle) * root.r * SHORE_DISTANCE,
        r: root.r * SHELL_SIZE,
        fileCount: 0,
    }
    root.children = [...(root.children ?? []), shell]
    ocean.files.set(path, shell)
    return shell
}

function searchCues(event, hits, searches) {
    if (event.kind === 'toolStart') {
        const origin = hits[0]?.node
        if (!origin) return []
        searches.set(event.toolUseId, origin)
        return [{ type: event.tool === 'Glob' ? 'sweep' : 'sonar', node: origin }]
    }
    if (event.kind !== 'toolEnd') return []
    const origin = searches.get(event.toolUseId)
    searches.delete(event.toolUseId)
    if (!origin) return []
    return hits.slice(0, MAX_ECHOES).map((hit) => ({ type: 'echo', from: origin, to: hit.node }))
}

function editCues(hits, ocean, t) {
    return hits.map(({ node, target }) => {
        const reef = node.kind === 'dir' && node.path !== target.path ? plantReef(ocean, node, target.path) : node
        markEdited(reef, target, t)
        return { type: 'sparkle', node: reef }
    })
}

export function cuesFor(event, hits, ocean, searches, t) {
    if (isSearchEvent(event)) return searchCues(event, hits, searches)
    if (event.kind === 'toolEnd' && EDIT_TOOLS.includes(event.tool)) return editCues(hits, ocean, t)
    return []
}
