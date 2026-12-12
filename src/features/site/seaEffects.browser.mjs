const DURATION = { sonar: 1.6, sweep: 1.8, echo: 1.3, sparkle: 1.1 }
const SONAR = '127, 240, 255'
const GOLD = '255, 209, 102'
const TAU = Math.PI * 2

function easeOut(p) {
    return 1 - (1 - p) ** 3
}

function reach(node, k) {
    return Math.max(node.r, 40 / k)
}

function drawSonar(ctx, item, p, k) {
    const max = reach(item.node, k)
    ctx.lineWidth = 2 / k
    for (let ring = 0; ring < 3; ring++) {
        const q = p * 1.4 - ring * 0.2
        if (q <= 0 || q >= 1) continue
        ctx.strokeStyle = `rgba(${SONAR}, ${0.85 * (1 - q)})`
        ctx.beginPath()
        ctx.arc(item.node.x, item.node.y, max * easeOut(q), 0, TAU)
        ctx.stroke()
    }
}

function drawSweep(ctx, item, p, k) {
    const { x, y } = item.node
    const radius = reach(item.node, k)
    const angle = item.seed + p * TAU * 1.25
    const fade = 1 - p ** 3
    const beam = ctx.createConicGradient(angle - TAU * 0.18, x, y)
    beam.addColorStop(0, `rgba(${SONAR}, 0)`)
    beam.addColorStop(0.18, `rgba(${SONAR}, ${0.35 * fade})`)
    beam.addColorStop(0.1801, `rgba(${SONAR}, 0)`)
    beam.addColorStop(1, `rgba(${SONAR}, 0)`)
    ctx.fillStyle = beam
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = `rgba(${SONAR}, ${0.9 * fade})`
    ctx.lineWidth = 2 / k
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius)
    ctx.stroke()
}

function drawEcho(ctx, item, p, k) {
    const { from, to } = item
    ctx.setLineDash([6 / k, 6 / k])
    ctx.strokeStyle = `rgba(${SONAR}, ${0.55 * (1 - p)})`
    ctx.lineWidth = 1.2 / k
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.beginPath()
    ctx.arc(to.x, to.y, Math.max(to.r, 4 / k) + (14 / k) * easeOut(p), 0, TAU)
    ctx.stroke()
    const q = easeOut(p)
    ctx.fillStyle = `rgba(${SONAR}, ${1 - p})`
    ctx.beginPath()
    ctx.arc(to.x + (from.x - to.x) * q, to.y + (from.y - to.y) * q, 3 / k, 0, TAU)
    ctx.fill()
}

function drawSparkle(ctx, item, p, k) {
    const { x, y, r } = item.node
    const distance = (Math.max(r, 6 / k) + 22 / k) * easeOut(p)
    ctx.fillStyle = `rgba(${GOLD}, ${1 - p})`
    for (let i = 0; i < 12; i++) {
        const angle = item.seed + (i / 12) * TAU
        const size = (i % 2 ? 2 : 3.2) * (1 - p)
        ctx.beginPath()
        ctx.arc(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, size / k, 0, TAU)
        ctx.fill()
    }
}

const DRAWERS = { sonar: drawSonar, sweep: drawSweep, echo: drawEcho, sparkle: drawSparkle }

export class SeaEffects {
    constructor() {
        this.items = []
    }

    apply(cues, t) {
        for (const cue of cues) this.items.push({ ...cue, start: t, seed: Math.random() * TAU })
    }

    draw(ctx, camera, t, dpr) {
        const { w, h, k } = camera
        this.items = this.items.filter((item) => t - item.start < DURATION[item.type])
        if (!this.items.length) return
        ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (w / 2 - camera.x * k), dpr * (h / 2 - camera.y * k))
        for (const item of this.items) DRAWERS[item.type](ctx, item, (t - item.start) / DURATION[item.type], k)
    }
}
