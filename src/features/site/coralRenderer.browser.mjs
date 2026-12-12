import { rand } from './oceanLayout.browser.mjs'

const TAU = Math.PI * 2

export function drawReefBranches(ctx, n, k, r, t) {
    const count = 3 + (n.seed % 4)
    ctx.strokeStyle = n.color
    ctx.lineCap = 'round'
    ctx.lineWidth = r * 0.2
    ctx.beginPath()
    for (let b = 0; b < count; b++) {
        const a = (n.seed % 628) / 100 + (b / count) * TAU + Math.sin(t * 0.8 + b + n.seed) * 0.04
        const len = r * (0.55 + 0.3 * rand(n.seed, b))
        const bend = (rand(n.seed, b + 9) - 0.5) * 0.9
        ctx.moveTo(n.x, n.y)
        ctx.quadraticCurveTo(n.x + Math.cos(a + bend) * len * 0.6, n.y + Math.sin(a + bend) * len * 0.6, n.x + Math.cos(a) * len, n.y + Math.sin(a) * len)
        if (r * k > 9) {
            const fa = a + (rand(n.seed, b + 3) > 0.5 ? 0.7 : -0.7)
            const fx = n.x + Math.cos(a) * len * 0.55
            const fy = n.y + Math.sin(a) * len * 0.55
            ctx.moveTo(fx, fy)
            ctx.lineTo(fx + Math.cos(fa) * len * 0.35, fy + Math.sin(fa) * len * 0.35)
        }
    }
    ctx.stroke()
}

export function drawShell(ctx, n, k) {
    const r = Math.max(n.r, 5 / k)
    const baseY = n.y + r * 0.55
    ctx.fillStyle = n.color
    ctx.beginPath()
    ctx.moveTo(n.x - r * 0.25, baseY)
    ctx.arc(n.x, baseY, r, Math.PI * 1.08, Math.PI * 1.92)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(120, 90, 50, 0.55)'
    ctx.lineWidth = Math.max(r * 0.07, 0.8 / k)
    ctx.beginPath()
    for (let i = 0; i <= 6; i++) {
        const a = Math.PI * (1.12 + i * 0.127)
        ctx.moveTo(n.x, baseY)
        ctx.lineTo(n.x + Math.cos(a) * r * 0.95, baseY + Math.sin(a) * r * 0.95)
    }
    ctx.stroke()
}

function drawDot(ctx, n, r) {
    ctx.fillStyle = n.color
    ctx.beginPath()
    ctx.arc(n.x, n.y, r, 0, TAU)
    ctx.fill()
}

function drawBrainCoral(ctx, n, r, sr) {
    drawDot(ctx, n, r)
    if (sr <= 7) return
    ctx.strokeStyle = 'rgba(30, 10, 50, 0.45)'
    ctx.lineWidth = r * 0.09
    ctx.beginPath()
    for (let i = -2; i <= 2; i++) {
        const yy = n.y + i * r * 0.32
        const half = Math.sqrt(Math.max(0, r * r * 0.75 - (i * r * 0.32) ** 2))
        for (let s = 0; s <= 12; s++) {
            const xx = n.x - half + (s / 12) * half * 2
            const wy = yy + Math.sin(s * 1.6 + i) * r * 0.07
            if (s) ctx.lineTo(xx, wy)
            else ctx.moveTo(xx, wy)
        }
    }
    ctx.stroke()
}

function drawSeaGrass(ctx, n, r, t) {
    ctx.strokeStyle = n.color
    ctx.lineCap = 'round'
    ctx.lineWidth = r * 0.09
    ctx.beginPath()
    for (let b = -3; b <= 3; b++) {
        const baseX = n.x + b * r * 0.2
        const baseY = n.y + r * 0.8
        const sway = Math.sin(t * 1.6 + b) * r * 0.25
        ctx.moveTo(baseX, baseY)
        ctx.quadraticCurveTo(baseX + sway * 0.5, n.y, baseX + sway, n.y - r * (0.5 + 0.1 * Math.abs(b)))
    }
    ctx.stroke()
}

function polar(n, a, radius) {
    return [n.x + Math.cos(a) * radius, n.y + Math.sin(a) * radius]
}

function traceStarfish(ctx, n, r, t) {
    const turn = -Math.PI / 2 + (n.seed % 100) / 160
    const tipWidth = r * 0.09
    ctx.beginPath()
    ctx.moveTo(...polar(n, turn - TAU / 10, r * 0.36))
    for (let i = 0; i < 5; i++) {
        const a = turn + (i * TAU) / 5
        const tip = a + Math.sin(t * 0.7 + i * 1.7 + n.seed) * 0.1
        const [tx, ty] = polar(n, tip, r * 0.86)
        ctx.quadraticCurveTo(...polar(n, a - 0.16, r * 0.6), tx + Math.cos(tip - Math.PI / 2) * tipWidth, ty + Math.sin(tip - Math.PI / 2) * tipWidth)
        ctx.arc(tx, ty, tipWidth, tip - Math.PI / 2, tip + Math.PI / 2)
        ctx.quadraticCurveTo(...polar(n, a + 0.16, r * 0.6), ...polar(n, a + TAU / 10, r * 0.36))
    }
    ctx.closePath()
    return turn
}

function drawStarfish(ctx, n, r, t) {
    const turn = traceStarfish(ctx, n, r, t)
    ctx.fillStyle = n.color
    ctx.fill()
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)'
    ctx.lineWidth = r * 0.05
    ctx.stroke()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
    for (let i = 0; i < 5; i++) {
        for (const reach of [0.3, 0.48, 0.66]) {
            ctx.beginPath()
            ctx.arc(...polar(n, turn + (i * TAU) / 5, r * reach), r * 0.05, 0, TAU)
            ctx.fill()
        }
    }
}

function armAngle(n, i, arms, t, kind) {
    return (i / arms) * TAU + (n.seed % 100) / 50 + Math.sin(t * 1.3 + i + n.seed) * (kind === 'm' ? 0.12 : 0.04)
}

function drawPolyp(ctx, n, r, sr, t) {
    const kind = n.data.k
    const arms = kind === 'm' ? 6 : 4
    drawDot(ctx, n, r * 0.3)
    ctx.strokeStyle = n.color
    ctx.lineCap = 'round'
    ctx.lineWidth = r * (kind === 'm' ? 0.12 : 0.18)
    ctx.beginPath()
    for (let i = 0; i < arms; i++) {
        const a = armAngle(n, i, arms, t, kind)
        ctx.moveTo(n.x, n.y)
        ctx.lineTo(n.x + Math.cos(a) * r * 0.92, n.y + Math.sin(a) * r * 0.92)
    }
    ctx.stroke()
    if (sr <= 10) return
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
    for (let i = 0; i < arms; i++) {
        const a = armAngle(n, i, arms, t, kind)
        ctx.beginPath()
        ctx.arc(n.x + Math.cos(a) * r * 0.92, n.y + Math.sin(a) * r * 0.92, r * 0.08, 0, TAU)
        ctx.fill()
    }
}

export function drawSymbol(ctx, n, k, t) {
    const sr = n.r * k
    const r = n.r * 0.85
    const kind = n.data.k
    if (sr < 3) drawDot(ctx, n, r)
    else if (kind === 'c') drawBrainCoral(ctx, n, r, sr)
    else if (kind === 't') drawSeaGrass(ctx, n, r, t)
    else if (kind === 's') drawStarfish(ctx, n, r, t)
    else drawPolyp(ctx, n, r, sr, t)
}
