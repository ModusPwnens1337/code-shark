import { WORLD_SIZE } from './camera.browser.mjs'
import { colorForFile } from './languages.browser.mjs'

export const PALETTE = {
    starfish: '#ff7aa8',
    label: 'rgba(225, 245, 255, 0.92)',
    labelDim: 'rgba(200, 230, 250, 0.6)',
}

const KIND_LABEL = { c: 'class', f: 'function', m: 'method', t: 'template', s: 'style' }

export function hash(text) {
    let h = 2166136261
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
    return h >>> 0
}

export function rand(seed, i) {
    const x = Math.sin(seed * 0.0001 + i * 12.9898) * 43758.5453
    return x - Math.floor(x)
}

function childrenOf(d) {
    if (d.c) return d.c
    if (!d.s || !d.s.length) return null
    return d.s.map((s, i) => ({ sym: true, n: s[0], k: s[1], line: s[2], end: s[3] ?? (d.s[i + 1]?.[2] ?? d.l + 1) - 1 }))
}

function decorate(n) {
    const d = n.data
    n.kind = d.sym ? 'sym' : d.c ? 'dir' : 'file'
    if (!n.parent) n.path = ''
    else if (n.kind === 'sym') n.path = `${n.parent.path}:${d.line}`
    else n.path = n.parent.path ? `${n.parent.path}/${d.n}` : d.n
    n.seed = hash(n.path)
    if (n.kind === 'file') {
        n.ext = d.n.split('.').pop()
        n.color = colorForFile(d.n)
    } else if (n.kind === 'sym') {
        n.color = d.k === 's' ? PALETTE.starfish : n.parent.color
    }
}

function leafValue(d) {
    if (d.sym) return Math.sqrt(Math.max(d.end - d.line + 1, 1)) + 1.5
    if (!d.c && !(d.s && d.s.length)) return Math.sqrt(d.l) + 3
    return 0
}

function padding(n) {
    if (n.kind === 'dir') return n.depth === 0 ? 60 : n.depth === 1 ? 24 : 7
    return n.kind === 'file' ? 1.2 : 0
}

export function buildOcean(index, d3 = globalThis.d3) {
    const root = d3.hierarchy(index.tree, childrenOf)
    root.each(decorate)
    root.sum(leafValue)
    root.sort((a, b) => b.value - a.value)
    d3.pack().size([WORLD_SIZE, WORLD_SIZE]).padding(padding)(root)
    const files = new Map()
    const dirs = new Map()
    root.eachAfter((n) => {
        if (n.kind === 'file') {
            n.fileCount = 1
            files.set(n.path, n)
        } else if (n.kind === 'sym') {
            n.fileCount = 0
        } else {
            n.fileCount = n.children.reduce((s, c) => s + c.fileCount, 0)
            dirs.set(n.path, n)
        }
    })
    return { root, files, dirs, base: index.base, index }
}

export function resetMarks(ocean) {
    const clear = (node) => {
        delete node.pulseAt
        delete node.visitedAt
        delete node.editedAt
        if (!node.children) return
        const added = node.children.filter((child) => child.planted || child.shell)
        for (const child of added) ocean.files.delete(child.path)
        if (added.length) node.children = node.children.filter((child) => !child.planted && !child.shell)
        node.children.forEach(clear)
    }
    clear(ocean.root)
}

const MAX_SHELL_FILES = 6

export function shellDetail(shell) {
    const touched = [...(shell.touched ?? new Map())].sort((a, b) => b[1] - a[1])
    if (!touched.length) return shell.mcp ? 'A dock on the shore: calls to this MCP server' : 'A shell on the shore: files outside the mapped code'
    const shown = touched.slice(0, MAX_SHELL_FILES).map(([file, count]) => (count > 1 ? `${file} ×${count}` : file))
    const more = touched.length > MAX_SHELL_FILES ? ` and ${touched.length - MAX_SHELL_FILES} more` : ''
    const total = shell.mcp ? touched.reduce((sum, [, count]) => sum + count, 0) : touched.length
    const noun = shell.mcp ? 'call' : 'file'
    return `${total} ${total === 1 ? noun : `${noun}s`} this session: ${shown.join(', ')}${more}`
}

export function describe(node) {
    if (node.kind === 'dir') return { title: node.path || 'ocean', detail: `${node.fileCount.toLocaleString()} files` }
    if (node.planted) return { title: node.path, detail: 'New file, written this session' }
    if (node.shell) return { title: node.data.n, detail: shellDetail(node) }
    if (node.kind === 'file') return { title: node.path, detail: `${node.data.l.toLocaleString()} lines · ${node.children?.length ?? 0} corals` }
    const d = node.data
    return { title: d.n, detail: `${KIND_LABEL[d.k]} · lines ${d.line}–${d.end} · ${node.parent.path}` }
}

export const CORAL_ZOOM_RADIUS = 22
const MIN_CORAL_PICK = 4

export function pick(root, camera, wx, wy) {
    let node = root
    for (;;) {
        if (!node.children) return node
        const next = node.children.find((c) => (wx - c.x) ** 2 + (wy - c.y) ** 2 <= c.r * c.r)
        if (node.kind === 'file' && node.r * camera.k <= CORAL_ZOOM_RADIUS) return next && next.r * camera.k >= MIN_CORAL_PICK ? next : node
        if (!next || next.r * camera.k < 2) return node
        node = next
    }
}
