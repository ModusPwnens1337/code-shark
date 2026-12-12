import { findNode } from './sharkDirector.browser.mjs'
import { plantingSpot } from './seaCues.browser.mjs'

function baseName(path) {
    return path.split('/').pop()
}

function changeMark(ocean, entry) {
    const node = findNode(ocean, entry.file)
    if (!node) return null
    const exact = node.path === entry.file
    const spot = exact ? node : plantingSpot(node, entry.file)
    return { type: 'flag', x: spot.x, y: spot.y, r: spot.r, file: entry.file, why: entry.why, label: baseName(entry.file), found: exact }
}

function createMark(ocean, entry) {
    const node = findNode(ocean, entry.file)
    if (!node) return null
    const spot = node.path === entry.file ? node : plantingSpot(node, entry.file)
    return { type: 'chest', x: spot.x, y: spot.y, r: spot.r, file: entry.file, why: entry.why, label: baseName(entry.file), found: true }
}

function riskMark(ocean, risk) {
    const node = risk.file ? findNode(ocean, risk.file) : null
    if (!node) return null
    const offset = node.r * 0.75
    return { type: 'buoy', x: node.x + offset, y: node.y - offset, r: Math.max(node.r * 0.3, 2), file: risk.file, why: risk.text, label: 'Risk', found: true }
}

export const UNPLANNED_WHY = 'Edited, but not in the plan'

function inRoots(file, roots) {
    if (file.startsWith('/') || file.startsWith('.')) return false
    return roots.some((root) => root === '.' || file.startsWith(`${root}/`))
}

function strayMark(ocean, file) {
    const node = findNode(ocean, file)
    if (!node) return null
    const spot = node.path === file ? node : plantingSpot(node, file)
    return { type: 'stray', x: spot.x, y: spot.y, r: spot.r, file, why: UNPLANNED_WHY, label: baseName(file), found: true }
}

export function planProgress(map, edited, roots) {
    const planned = new Set([...map.change, ...map.create].map((entry) => entry.file))
    const done = new Set([...planned].filter((file) => edited.has(file)))
    const unplanned = [...edited].filter((file) => !planned.has(file) && inRoots(file, roots))
    return { done, total: planned.size, unplanned }
}

const NO_PROGRESS = { done: new Set(), total: 0, unplanned: [] }

function withDone(mark, progress) {
    if (mark) mark.done = progress.done.has(mark.file)
    return mark
}

export function markTreasure(ocean, map, progress = NO_PROGRESS) {
    return {
        change: map.change.map((entry) => withDone(changeMark(ocean, entry), progress)),
        create: map.create.map((entry) => withDone(createMark(ocean, entry), progress)),
        risks: map.risks.map((risk) => riskMark(ocean, risk)),
        unplanned: progress.unplanned.map((file) => strayMark(ocean, file)),
    }
}

export function placedMarks(marks) {
    return [...marks.change, ...marks.create, ...marks.risks, ...(marks.unplanned ?? [])].filter(Boolean)
}

export function frameOf(marks) {
    if (!marks.length) return null
    const left = Math.min(...marks.map((mark) => mark.x - mark.r))
    const right = Math.max(...marks.map((mark) => mark.x + mark.r))
    const top = Math.min(...marks.map((mark) => mark.y - mark.r))
    const bottom = Math.max(...marks.map((mark) => mark.y + mark.r))
    return { x: (left + right) / 2, y: (top + bottom) / 2, width: Math.max(right - left, 1), height: Math.max(bottom - top, 1) }
}
