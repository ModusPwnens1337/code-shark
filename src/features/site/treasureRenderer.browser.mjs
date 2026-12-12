const DIM = 'rgba(1, 8, 16, 0.62)'
const GOLD = '#ffd166'
const DONE = '#5fd38d'
const STRAY = '#ff9f43'
const MIN_SPOTLIGHT = 26
const TAU = Math.PI * 2

let overlay = null

function overlayCanvas(width, height) {
    if (!overlay) overlay = document.createElement('canvas')
    if (overlay.width !== width || overlay.height !== height) {
        overlay.width = width
        overlay.height = height
    }
    return overlay
}

function spotlightRadius(mark, k) {
    return Math.max(mark.r * k * 1.7, MIN_SPOTLIGHT)
}

function drawDimmer(ctx, marks, camera, dpr) {
    const canvas = overlayCanvas(ctx.canvas.width, ctx.canvas.height)
    const dim = canvas.getContext('2d')
    dim.setTransform(1, 0, 0, 1, 0, 0)
    dim.clearRect(0, 0, canvas.width, canvas.height)
    dim.fillStyle = DIM
    dim.fillRect(0, 0, canvas.width, canvas.height)
    dim.globalCompositeOperation = 'destination-out'
    for (const mark of marks) {
        const [sx, sy] = camera.toScreen(mark.x, mark.y)
        const radius = spotlightRadius(mark, camera.k) * dpr
        const light = dim.createRadialGradient(sx * dpr, sy * dpr, radius * 0.55, sx * dpr, sy * dpr, radius)
        light.addColorStop(0, 'rgba(0, 0, 0, 1)')
        light.addColorStop(1, 'rgba(0, 0, 0, 0)')
        dim.fillStyle = light
        dim.fillRect(sx * dpr - radius, sy * dpr - radius, radius * 2, radius * 2)
    }
    dim.globalCompositeOperation = 'source-over'
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(canvas, 0, 0)
}

function drawFlag(ctx, x, y, t, seed) {
    ctx.strokeStyle = '#e9e2cf'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x, y - 28)
    ctx.stroke()
    const wave = Math.sin(t * 3 + seed) * 2.5
    ctx.fillStyle = GOLD
    ctx.beginPath()
    ctx.moveTo(x, y - 28)
    ctx.quadraticCurveTo(x + 9, y - 27 + wave, x + 18, y - 22 + wave)
    ctx.quadraticCurveTo(x + 9, y - 18 - wave, x, y - 16)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x, y, 3, 0, TAU)
    ctx.fill()
}

function drawChest(ctx, x, y, t, seed) {
    ctx.fillStyle = '#8b5a2b'
    ctx.strokeStyle = '#3d2410'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.roundRect(x - 11, y - 8, 22, 15, 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = GOLD
    ctx.fillRect(x - 11, y - 3, 22, 3)
    ctx.fillRect(x - 2, y - 4, 4, 6)
    ctx.beginPath()
    ctx.ellipse(x, y - 8, 11, 5, 0, Math.PI, TAU)
    ctx.fillStyle = '#a06a35'
    ctx.fill()
    ctx.stroke()
    const glint = (Math.sin(t * 2.4 + seed) + 1) / 2
    ctx.fillStyle = `rgba(255, 240, 180, ${glint})`
    ctx.beginPath()
    ctx.arc(x + 7, y - 13, 1.8, 0, TAU)
    ctx.fill()
}

function drawBuoy(ctx, x, y, t, seed) {
    const bob = Math.sin(t * 2 + seed) * 2
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y + bob, 8, 0, TAU)
    ctx.clip()
    ctx.fillStyle = '#f4f1ea'
    ctx.fillRect(x - 8, y + bob - 8, 16, 16)
    ctx.fillStyle = '#e24c4b'
    ctx.fillRect(x - 8, y + bob - 8, 16, 5)
    ctx.fillRect(x - 8, y + bob + 3, 16, 5)
    ctx.restore()
    ctx.strokeStyle = '#7a1f1f'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.arc(x, y + bob, 8, 0, TAU)
    ctx.stroke()
}

function drawStray(ctx, x, y, t, seed) {
    const pulse = 7 + Math.sin(t * 2.5 + seed)
    ctx.strokeStyle = STRAY
    ctx.lineWidth = 1.8
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.arc(x, y, pulse, 0, TAU)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = STRAY
    ctx.font = '700 10px ui-sans-serif, system-ui, -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('?', x, y + 0.5)
}

export function drawDoneBadge(ctx, x, y) {
    ctx.fillStyle = DONE
    ctx.strokeStyle = 'rgba(3, 18, 32, 0.9)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(x - 10, y - 10, 7, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = '#06301c'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x - 13.5, y - 10)
    ctx.lineTo(x - 11, y - 7.5)
    ctx.lineTo(x - 6.5, y - 12.5)
    ctx.stroke()
}

const JELLY_COLORS = { must: '255, 93, 115', nit: '255, 190, 90' }
const JELLY_SCALE = 1.5

function drawJelly(ctx, screenX, screenY, t, seed, mark) {
    ctx.save()
    ctx.translate(screenX, screenY)
    ctx.scale(JELLY_SCALE, JELLY_SCALE)
    drawJellyBody(ctx, t, seed, JELLY_COLORS[mark.severity] ?? JELLY_COLORS.must)
    ctx.restore()
}

function drawJellyBody(ctx, t, seed, color) {
    const x = 0
    const pulse = 1 + Math.sin(t * 3 + seed) * 0.08
    const bob = Math.sin(t * 1.6 + seed) * 2
    const top = bob - 6
    ctx.strokeStyle = `rgba(${color}, 0.75)`
    ctx.lineWidth = 1.3
    for (let i = -2; i <= 2; i++) {
        ctx.beginPath()
        ctx.moveTo(x + i * 3, top + 6)
        for (let step = 1; step <= 4; step++) ctx.lineTo(x + i * 3 + Math.sin(t * 4 + seed + i + step) * 1.6, top + 6 + step * 3.5)
        ctx.stroke()
    }
    const glow = ctx.createRadialGradient(x, top + 2, 1, x, top + 2, 12 * pulse)
    glow.addColorStop(0, `rgba(${color}, 0.95)`)
    glow.addColorStop(1, `rgba(${color}, 0.35)`)
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.ellipse(x, top + 6, 10 * pulse, 10 * pulse, 0, Math.PI, TAU)
    ctx.quadraticCurveTo(x, top + 9, x - 10 * pulse, top + 6)
    ctx.fill()
}

export const MARKERS = { flag: drawFlag, chest: drawChest, buoy: drawBuoy, stray: drawStray, jelly: drawJelly }
const LABEL_COLORS = { buoy: '#ffb4b0', stray: '#ffc48a', jelly: '#ffc2cb' }
const SWIM_AWAY_SECONDS = 3

function swimAway(mark, t) {
    if (mark.fixedAt == null) return { gone: false, rise: 0, alpha: 1 }
    const age = Math.max(t - mark.fixedAt, 0)
    return { gone: age > SWIM_AWAY_SECONDS, rise: age * 45, alpha: 1 - age / SWIM_AWAY_SECONDS }
}

function drawMarkLabel(ctx, mark, x, y) {
    ctx.font = '600 11px ui-sans-serif, system-ui, -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(3, 18, 32, 0.85)'
    ctx.strokeText(mark.label, x, y + 12)
    ctx.fillStyle = mark.done ? '#b8f2cf' : (LABEL_COLORS[mark.type] ?? '#fff4d6')
    ctx.fillText(mark.label, x, y + 12)
}

export function drawTreasure(ctx, marks, camera, t, dpr) {
    const shown = marks.filter((mark) => !swimAway(mark, t).gone)
    if (!shown.length) return
    drawDimmer(ctx, shown, camera, dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    shown.forEach((mark, i) => {
        const [x, screenY] = camera.toScreen(mark.x, mark.y)
        const { rise, alpha } = swimAway(mark, t)
        const y = screenY - rise
        if (x < -40 || y < -40 || x > camera.w + 40 || y > camera.h + 40) return
        ctx.globalAlpha = alpha
        MARKERS[mark.type](ctx, x, y, t, i, mark)
        if (mark.done) drawDoneBadge(ctx, x, y)
        drawMarkLabel(ctx, mark, x, y)
        ctx.globalAlpha = 1
    })
}
