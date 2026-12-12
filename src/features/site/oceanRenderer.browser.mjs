import { CORAL_ZOOM_RADIUS, PALETTE } from './oceanLayout.browser.mjs'
import { drawReefBranches, drawShell, drawSymbol } from './coralRenderer.browser.mjs'

const MAX_LABELS = 400

function drawDir(ctx, n, k) {
    ctx.beginPath()
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
    if (n.depth === 0) {
        ctx.fillStyle = 'rgba(40, 120, 170, 0.10)'
        ctx.fill()
        return
    }
    ctx.fillStyle = n.depth === 1 ? 'rgba(70, 170, 210, 0.10)' : 'rgba(2, 20, 40, 0.16)'
    ctx.fill()
    ctx.lineWidth = (n.depth === 1 ? 2 : 1) / k
    ctx.strokeStyle = n.depth === 1 ? 'rgba(150, 225, 255, 0.35)' : 'rgba(150, 215, 245, 0.14)'
    ctx.stroke()
}

function drawFile(ctx, n, k, t, showCorals) {
    if (n.shell) {
        drawShell(ctx, n, k)
        return
    }
    if (n.r * k < 2.5) {
        ctx.fillStyle = n.color
        ctx.fillRect(n.x - n.r * 0.6, n.y - n.r * 0.6, n.r * 1.2, n.r * 1.2)
        return
    }
    ctx.beginPath()
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
    ctx.fillStyle = showCorals ? 'rgba(10, 35, 55, 0.55)' : 'rgba(10, 35, 55, 0.35)'
    ctx.fill()
    if (!showCorals) {
        drawReefBranches(ctx, n, k, n.r * 0.95, t)
        return
    }
    ctx.lineWidth = 1 / k
    ctx.strokeStyle = `${n.color}66`
    ctx.stroke()
}

const PULSE_SECONDS = 2.5
const GROW_SECONDS = 1.2

function growthScale(n, t) {
    if (n.editedAt === undefined || t - n.editedAt > GROW_SECONDS) return 1
    const p = (t - n.editedAt) / GROW_SECONDS - 1
    return 0.35 + 0.65 * (1 + 2.70158 * p ** 3 + 1.70158 * p ** 2)
}

function scaled(ctx, n, scale, draw) {
    if (scale === 1) {
        draw()
        return
    }
    ctx.save()
    ctx.translate(n.x, n.y)
    ctx.scale(scale, scale)
    ctx.translate(-n.x, -n.y)
    draw()
    ctx.restore()
}

function drawHighlight(ctx, n, k, t) {
    const age = n.pulseAt === undefined ? Infinity : t - n.pulseAt
    const minR = (n.kind === 'sym' ? 3 : 6) / k
    if (n.visitedAt !== undefined || n.editedAt !== undefined) {
        ctx.beginPath()
        ctx.arc(n.x, n.y, Math.max(n.r, minR) + 1.5 / k, 0, Math.PI * 2)
        ctx.lineWidth = (n.editedAt === undefined ? 1.5 : 2.2) / k
        ctx.strokeStyle = n.editedAt === undefined ? 'rgba(255, 255, 255, 0.4)' : 'rgba(255, 209, 102, 0.85)'
        ctx.stroke()
    }
    if (age > PULSE_SECONDS) return
    const fade = 1 - age / PULSE_SECONDS
    ctx.beginPath()
    ctx.arc(n.x, n.y, Math.max(n.r, minR) * (1 + age * 0.35) + 2 / k, 0, Math.PI * 2)
    ctx.lineWidth = (n.kind === 'dir' ? 2 : 3) / k
    ctx.strokeStyle = `rgba(127, 240, 255, ${0.9 * fade})`
    ctx.stroke()
}

function isOffScreen(sx, sy, sr, camera) {
    return sx + sr < 0 || sx - sr > camera.w || sy + sr < 0 || sy - sr > camera.h || sr < 0.5
}

function dirLabel(n, sx, sy, sr) {
    return { n, sx, sy: sy - sr + 16 + (n.depth === 1 ? 6 : 0), size: n.depth === 1 ? 18 : 12, text: n.data.n }
}

export function drawOcean(ctx, ocean, camera, t, dpr) {
    const { w, h, k } = camera
    const labels = []
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (w / 2 - camera.x * k), dpr * (h / 2 - camera.y * k))
    const visit = (n) => {
        const sr = n.r * k
        const sx = (n.x - camera.x) * k + w / 2
        const sy = (n.y - camera.y) * k + h / 2
        if (isOffScreen(sx, sy, sr, camera)) return
        if (n.kind === 'dir') {
            drawDir(ctx, n, k)
            if (n.depth > 0 && sr > 55) labels.push(dirLabel(n, sx, sy, sr))
            n.children?.forEach(visit)
        } else if (n.kind === 'file') {
            const showCorals = sr > CORAL_ZOOM_RADIUS && n.children
            scaled(ctx, n, growthScale(n, t), () => drawFile(ctx, n, k, t, showCorals))
            if (sr > 26 || (n.shell && sr > 6)) labels.push({ n, sx, sy: showCorals ? sy - sr + 12 : sy + sr + 11, size: 11, text: n.data.n })
            if (showCorals) n.children.forEach(visit)
        } else {
            scaled(ctx, n, growthScale(n, t), () => drawSymbol(ctx, n, k, t))
            if (sr > 16) labels.push({ n, sx, sy: sy + sr + 9, size: 10, text: n.data.n, dim: true })
        }
        if (n.pulseAt !== undefined || n.visitedAt !== undefined) drawHighlight(ctx, n, k, t)
    }
    visit(ocean.root)
    return labels
}

const SHELL_LABEL_SECONDS = 6

const PILL_TONE = { line: 'rgba(233, 216, 166, 0.7)', text: '#fff4d6' }
export const TEST_PASSED = { line: 'rgba(95, 211, 141, 0.9)', text: '#b8f2cf' }
const TEST_FAILED = { line: 'rgba(255, 93, 115, 0.9)', text: '#ffc2cb' }

export function drawActivityPill(ctx, text, x, y, alpha, tone = PILL_TONE) {
    ctx.font = '600 11px ui-sans-serif, system-ui, -apple-system, sans-serif'
    const width = ctx.measureText(text).width + 16
    ctx.globalAlpha = alpha
    ctx.fillStyle = 'rgba(6, 30, 50, 0.88)'
    ctx.strokeStyle = tone.line
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(x - width / 2, y - 11, width, 22, 11)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = tone.text
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x, y + 0.5)
    ctx.globalAlpha = 1
}

function drawTestBadge(ctx, shell, camera) {
    const { passed, failed } = shell.testResult
    const [sx, sy] = camera.toScreen(shell.x, shell.y)
    const below = Math.max(shell.r * camera.k, 6) + 20
    const text = failed ? `✗ ${failed} failed · ${passed} passed` : `✓ ${passed} passed`
    drawActivityPill(ctx, text, sx, sy + below, 1, failed ? TEST_FAILED : TEST_PASSED)
}

export function drawShellActivity(ctx, ocean, camera, t, dpr) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    for (const shell of ocean.root.children ?? []) {
        if (shell.shell && shell.testResult) drawTestBadge(ctx, shell, camera)
        if (!shell.shell || shell.lastAt === undefined) continue
        const age = t - shell.lastAt
        if (age > SHELL_LABEL_SECONDS || age < 0) continue
        const [sx, sy] = camera.toScreen(shell.x, shell.y)
        const above = Math.max(shell.r * camera.k, 6) + 22
        drawActivityPill(ctx, shell.lastFile, sx, sy - above, Math.min(1, (SHELL_LABEL_SECONDS - age) / 1.5))
    }
}

function overlaps(box, placed) {
    return placed.some((b) => box[0] < b[0] + b[2] && box[0] + box[2] > b[0] && box[1] < b[1] + b[3] && box[1] + box[3] > b[1])
}

function labelColor(label, highlightPath) {
    if (label.n.path === highlightPath) return '#ffffff'
    return label.dim ? PALETTE.labelDim : PALETTE.label
}

export function drawLabels(ctx, labels, dpr, highlightPath) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    const placed = []
    for (const label of labels.slice(0, MAX_LABELS)) {
        ctx.font = `${label.n.kind === 'dir' ? 600 : 500} ${label.size}px ui-sans-serif, system-ui, -apple-system, sans-serif`
        const width = ctx.measureText(label.text).width
        const box = [label.sx - width / 2 - 3, label.sy - label.size / 2 - 2, width + 6, label.size + 4]
        if (overlaps(box, placed)) continue
        placed.push(box)
        ctx.lineWidth = 3
        ctx.strokeStyle = 'rgba(3, 18, 32, 0.75)'
        ctx.strokeText(label.text, label.sx, label.sy)
        ctx.fillStyle = labelColor(label, highlightPath)
        ctx.fillText(label.text, label.sx, label.sy)
    }
}
