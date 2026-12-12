import { drawShark } from './shark.browser.mjs'
import { drawShell, drawSymbol } from './coralRenderer.browser.mjs'
import { PALETTE } from './oceanLayout.browser.mjs'
import { colorForFile } from './languages.browser.mjs'
import { DOCK_COLOR, SHELL_COLOR } from './seaCues.browser.mjs'
import { drawActivityPill, TEST_PASSED } from './oceanRenderer.browser.mjs'
import { MARKERS, drawDoneBadge } from './treasureRenderer.browser.mjs'

const ICON_WIDTH = 46
const ICON_HEIGHT = 34
const OPEN_KEY = 'code-shark-key-open'
const MARKER_Y = { flag: 29, jelly: 12 }
const POSE ={ x: 23, y: 16, angle: 0, phase: 0.8, facing: 1 }

function shark(length) {
    return (ctx) => drawShark(ctx, POSE, length)
}

function shell(color) {
    return (ctx) => drawShell(ctx, { x: 23, y: 14, r: 11, color }, 1)
}

function marker(type, extra = {}) {
    return (ctx) => {
        ctx.translate(23, MARKER_Y[type] ?? 17)
        ctx.scale(0.8, 0.8)
        MARKERS[type](ctx, 0, 0, 0, 0, { type, ...extra })
        if (extra.done) drawDoneBadge(ctx, 0, 0)
    }
}

function coral(kind, color) {
    return (ctx) => drawSymbol(ctx, { x: 23, y: 17, r: 14, seed: 41, color, data: { k: kind } }, 1, 0)
}

const GROUPS = [
    {
        heading: 'Sea life',
        rows: [
            [shark(40), 'The agent (Claude, Copilot or Codex), swimming to what it reads and edits'],
            [shark(24), 'A baby shark: a subagent the agent sent out'],
            [shell(SHELL_COLOR), 'A shell: files outside the mapped code'],
            [shell(DOCK_COLOR), 'A dock: an MCP server, like GitHub or Jira'],
            [(ctx) => drawActivityPill(ctx, '✓ 5', 23, 17, 1, TEST_PASSED), 'The latest Playwright test run'],
        ],
    },
    {
        heading: 'Corals',
        rows: [
            [coral('c', colorForFile('a.php')), 'Brain coral: a class'],
            [coral('f', colorForFile('a.ts')), 'Branching coral: a function or method'],
            [coral('t', colorForFile('a.vue')), 'Sea grass: a Vue template'],
            [coral('s', PALETTE.starfish), 'Starfish: a Vue file’s styles'],
        ],
    },
    {
        heading: 'Treasure map',
        mapOnly: true,
        rows: [
            [marker('flag'), 'A file the plan changes'],
            [marker('chest'), 'A file the plan creates'],
            [marker('buoy'), 'A risk in the plan'],
            [marker('flag', { done: true }), 'A planned file that has been edited'],
            [marker('stray'), 'An edit the plan did not list'],
            [marker('jelly', { severity: 'must' }), 'A must-fix review finding'],
            [marker('jelly', { severity: 'nit' }), 'A review nit'],
        ],
    },
]

function icon(draw, width = ICON_WIDTH, height = ICON_HEIGHT) {
    const canvas = document.createElement('canvas')
    const dpr = window.devicePixelRatio || 1
    canvas.width = width * dpr
    canvas.height = height * dpr
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    const ctx = canvas.getContext('2d')
    ctx.scale(dpr, dpr)
    draw(ctx)
    return canvas
}

const BULLET_SIZE = 20

export function markerBullet(type, extra = {}) {
    const scale = BULLET_SIZE / ICON_HEIGHT
    const canvas = icon(
        (ctx) => {
            ctx.translate(BULLET_SIZE / 2 - 23 * scale, 0)
            ctx.scale(scale, scale)
            marker(type, extra)(ctx)
        },
        BULLET_SIZE,
        BULLET_SIZE,
    )
    canvas.className = 'bullet'
    return canvas
}

function remembered() {
    try {
        return localStorage.getItem(OPEN_KEY) === 'true'
    } catch {
        return false
    }
}

function remember(open) {
    try {
        localStorage.setItem(OPEN_KEY, String(open))
    } catch {
        return
    }
}

export function buildMarkerKey() {
    const key = document.getElementById('key')
    const list = key.querySelector('ul')
    for (const { heading, mapOnly, rows } of GROUPS) {
        const title = document.createElement('li')
        title.className = `key-heading${mapOnly ? ' map-only' : ''}`
        title.textContent = heading
        list.append(title)
        for (const [draw, text] of rows) {
            const item = document.createElement('li')
            if (mapOnly) item.className = 'map-only'
            const label = document.createElement('span')
            label.textContent = text
            item.append(icon(draw), label)
            list.append(item)
        }
    }
    key.open = remembered()
    key.addEventListener('toggle', () => remember(key.open))
}
