const BACK = '#7f909e'
const BELLY = '#eef2f4'
const FIN = '#6a7b89'
const OUTLINE = '#26333d'
const MAX_PITCH = 0.7
const TURN_THRESHOLD = 0.3

export class Shark {
    constructor(x = 0, y = 0) {
        this.x = x
        this.y = y
        this.vx = 0
        this.vy = 0
        this.angle = 0
        this.facing = 1
        this.phase = Math.random() * 10
        this.orbit = 0
        this.target = null
    }

    swimTo(x, y, r = 0) {
        this.target = { x, y, r }
    }

    get arrived() {
        if (!this.target) return true
        return Math.hypot(this.target.x - this.x, this.target.y - this.y) < Math.max(this.target.r * 1.4, 1)
    }

    aimPoint(dt, k) {
        const { x, y, r } = this.target
        const orbitR = Math.max(r * 0.8, 28 / k)
        if (Math.hypot(x - this.x, y - this.y) >= orbitR * 1.4) {
            this.orbit = Math.atan2(this.y - y, this.x - x) + 0.6
            return [x, y]
        }
        this.orbit += dt * Math.min(1.4, 70 / (orbitR * k))
        return [x + Math.cos(this.orbit) * orbitR, y + Math.sin(this.orbit) * orbitR]
    }

    update(dt, k) {
        if (!this.target) return
        const [tx, ty] = this.aimPoint(dt, k)
        const dx = tx - this.x
        const dy = ty - this.y
        const d = Math.hypot(dx, dy) || 1
        const speed = Math.min(Math.max(d * 2.4, 90 / k), 6000)
        const steer = 1 - Math.exp(-dt * 5)
        this.vx += ((dx / d) * speed - this.vx) * steer
        this.vy += ((dy / d) * speed - this.vy) * steer
        this.x += this.vx * dt
        this.y += this.vy * dt
        const heading = Math.atan2(this.vy, this.vx)
        this.angle += Math.atan2(Math.sin(heading - this.angle), Math.cos(heading - this.angle)) * (1 - Math.exp(-dt * 8))
        const ahead = Math.cos(this.angle)
        if (ahead > TURN_THRESHOLD) this.facing = 1
        else if (ahead < -TURN_THRESHOLD) this.facing = -1
        this.phase += dt * (5 + Math.min((Math.hypot(this.vx, this.vy) * k) / 60, 12))
    }
}

function traceBody(ctx, L) {
    ctx.beginPath()
    ctx.moveTo(0.5 * L, 0.02 * L)
    ctx.bezierCurveTo(0.46 * L, -0.06 * L, 0.32 * L, -0.13 * L, 0.12 * L, -0.14 * L)
    ctx.bezierCurveTo(-0.06 * L, -0.15 * L, -0.2 * L, -0.09 * L, -0.31 * L, -0.03 * L)
    ctx.lineTo(-0.31 * L, 0.025 * L)
    ctx.bezierCurveTo(-0.2 * L, 0.07 * L, -0.02 * L, 0.13 * L, 0.14 * L, 0.115 * L)
    ctx.bezierCurveTo(0.3 * L, 0.1 * L, 0.42 * L, 0.075 * L, 0.5 * L, 0.02 * L)
    ctx.closePath()
}

function drawCountershading(ctx, L) {
    ctx.save()
    traceBody(ctx, L)
    ctx.clip()
    ctx.fillStyle = BELLY
    ctx.fillRect(-0.4 * L, -0.2 * L, 0.95 * L, 0.4 * L)
    ctx.fillStyle = BACK
    ctx.beginPath()
    ctx.moveTo(0.55 * L, -0.3 * L)
    ctx.lineTo(0.55 * L, 0.01 * L)
    for (let i = 0; i <= 14; i++) {
        const x = 0.5 * L - (i / 14) * 0.84 * L
        const jag = i % 2 ? 0.028 : -0.004
        ctx.lineTo(x, (0.035 + jag - i * 0.002) * L)
    }
    ctx.lineTo(-0.4 * L, -0.3 * L)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
}

function fillFin(ctx, points) {
    ctx.beginPath()
    ctx.moveTo(points[0][0], points[0][1])
    for (let i = 1; i < points.length; i += 2) ctx.quadraticCurveTo(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1])
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
}

function drawTail(ctx, L, phase) {
    const beat = 0.8 + 0.2 * Math.sin(phase)
    ctx.save()
    ctx.translate(-0.29 * L, 0)
    ctx.scale(beat, 1)
    ctx.translate(0.29 * L, 0)
    ctx.fillStyle = FIN
    ctx.beginPath()
    ctx.moveTo(-0.27 * L, -0.04 * L)
    ctx.quadraticCurveTo(-0.38 * L, -0.12 * L, -0.5 * L, -0.3 * L)
    ctx.quadraticCurveTo(-0.44 * L, -0.12 * L, -0.42 * L, 0)
    ctx.quadraticCurveTo(-0.44 * L, 0.1 * L, -0.48 * L, 0.22 * L)
    ctx.quadraticCurveTo(-0.38 * L, 0.1 * L, -0.27 * L, 0.04 * L)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
}

function drawFins(ctx, L) {
    fillFin(ctx, [
        [0.1 * L, -0.13 * L],
        [0.05 * L, -0.25 * L],
        [-0.04 * L, -0.33 * L],
        [-0.05 * L, -0.22 * L],
        [-0.12 * L, -0.125 * L],
    ])
    fillFin(ctx, [
        [-0.22 * L, -0.065 * L],
        [-0.25 * L, -0.08 * L],
        [-0.27 * L, -0.1 * L],
        [-0.265 * L, -0.07 * L],
        [-0.27 * L, -0.05 * L],
    ])
    fillFin(ctx, [
        [-0.13 * L, 0.085 * L],
        [-0.17 * L, 0.11 * L],
        [-0.2 * L, 0.14 * L],
        [-0.19 * L, 0.1 * L],
        [-0.2 * L, 0.07 * L],
    ])
}

function drawPectoralFin(ctx, L) {
    fillFin(ctx, [
        [0.2 * L, 0.06 * L],
        [0.14 * L, 0.16 * L],
        [0.02 * L, 0.27 * L],
        [0.09 * L, 0.15 * L],
        [0.08 * L, 0.085 * L],
    ])
}

function drawFace(ctx, L) {
    ctx.strokeStyle = 'rgba(38, 51, 61, 0.55)'
    ctx.lineWidth = Math.max(0.8, L * 0.008)
    ctx.beginPath()
    for (let i = 0; i < 5; i++) {
        const x = 0.27 * L - i * 0.022 * L
        ctx.moveTo(x, -0.035 * L)
        ctx.quadraticCurveTo(x - 0.012 * L, 0.01 * L, x, 0.055 * L)
    }
    ctx.stroke()
    ctx.strokeStyle = OUTLINE
    ctx.lineWidth = Math.max(0.8, L * 0.009)
    ctx.beginPath()
    ctx.moveTo(0.44 * L, 0.06 * L)
    ctx.quadraticCurveTo(0.37 * L, 0.088 * L, 0.3 * L, 0.072 * L)
    ctx.stroke()
    ctx.fillStyle = '#0b1218'
    ctx.beginPath()
    ctx.arc(0.38 * L, -0.025 * L, Math.max(1.1, L * 0.016), 0, Math.PI * 2)
    ctx.fill()
}

function pitchOf(angle, facing) {
    const pitch = Math.atan2(Math.sin(angle), Math.cos(angle) * facing)
    return Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch))
}

function facingOf(pose) {
    return pose.facing ?? (Math.cos(pose.angle) >= 0 ? 1 : -1)
}

export function swimDirection(pose) {
    const facing = facingOf(pose)
    const pitch = pitchOf(pose.angle, facing)
    return facing > 0 ? pitch : Math.PI - pitch
}

export function tailPoint(pose, L) {
    const direction = swimDirection(pose)
    return [pose.x - Math.cos(direction) * L * 0.44, pose.y - Math.sin(direction) * L * 0.44]
}

export function drawShark(ctx, pose, L, alpha = 1) {
    const facing = facingOf(pose)
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(pose.x, pose.y + Math.sin(pose.phase * 0.5) * L * 0.01)
    ctx.fillStyle = 'rgba(0, 10, 20, 0.22)'
    ctx.beginPath()
    ctx.ellipse(0, L * 0.34, L * 0.38, L * 0.05, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.scale(facing, 1)
    ctx.rotate(pitchOf(pose.angle, facing))
    ctx.lineJoin = 'round'
    ctx.strokeStyle = OUTLINE
    ctx.lineWidth = Math.max(1, L * 0.012)
    ctx.fillStyle = FIN
    drawFins(ctx, L)
    drawCountershading(ctx, L)
    traceBody(ctx, L)
    ctx.stroke()
    drawTail(ctx, L, pose.phase)
    ctx.fillStyle = FIN
    drawPectoralFin(ctx, L)
    drawFace(ctx, L)
    ctx.restore()
}
