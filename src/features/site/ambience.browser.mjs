const EDDY_LIFE = 1.4
const EDDY_CURL = Math.PI * 1.3

export class Ambience {
    constructor(count = 140) {
        this.snow = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7, s: Math.random() }))
        this.eddies = []
        this.side = 1
    }

    addEddy(wx, wy, direction, size) {
        this.side = -this.side
        this.eddies.push({ wx, wy, back: direction + Math.PI, side: this.side, size, life: 0 })
    }

    drawBackground(ctx, camera, t, dpr) {
        const { w, h } = camera
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        const g = ctx.createLinearGradient(0, 0, 0, h)
        g.addColorStop(0, '#0d4466')
        g.addColorStop(0.55, '#072c47')
        g.addColorStop(1, '#03172a')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
        this.drawLightRays(ctx, w, h, t)
    }

    drawLightRays(ctx, w, h, t) {
        const rays = ctx.createLinearGradient(0, 0, 0, h * 0.8)
        rays.addColorStop(0, 'rgba(190, 235, 255, 0.07)')
        rays.addColorStop(1, 'rgba(190, 235, 255, 0)')
        ctx.fillStyle = rays
        for (let i = 0; i < 6; i++) {
            const x = ((i + 0.5) / 6) * w + Math.sin(t * 0.15 + i * 1.7) * w * 0.05
            const spread = w * (0.05 + 0.03 * Math.sin(t * 0.2 + i))
            ctx.beginPath()
            ctx.moveTo(x - spread * 0.3, 0)
            ctx.lineTo(x + spread * 0.3, 0)
            ctx.lineTo(x + spread * 1.6 - w * 0.08, h * 0.8)
            ctx.lineTo(x - spread * 1.6 - w * 0.08, h * 0.8)
            ctx.closePath()
            ctx.fill()
        }
    }

    drawForeground(ctx, camera, t, dt, dpr) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        this.drawSnow(ctx, camera, t)
        ctx.globalAlpha = 1
        this.drawWake(ctx, camera, dt)
    }

    drawSnow(ctx, camera, t) {
        const { w, h } = camera
        ctx.fillStyle = 'rgba(220, 240, 255, 0.35)'
        for (const p of this.snow) {
            const px = (((p.x * w - camera.x * camera.k * 0.04 * p.z + Math.sin(t * 0.3 + p.s * 9) * 8) % w) + w) % w
            const py = (((p.y * h + t * 6 * p.z - camera.y * camera.k * 0.04 * p.z) % h) + h) % h
            ctx.globalAlpha = 0.25 + p.z * 0.5
            ctx.fillRect(px, py, 1.2 * p.z + 0.4, 1.2 * p.z + 0.4)
        }
    }

    drawWake(ctx, camera, dt) {
        ctx.lineCap = 'round'
        this.eddies = this.eddies.filter((eddy) => (eddy.life += dt) < EDDY_LIFE)
        for (const eddy of this.eddies) {
            const p = eddy.life / EDDY_LIFE
            const [sx, sy] = camera.toScreen(eddy.wx, eddy.wy)
            const across = eddy.back + (eddy.side * Math.PI) / 2
            const cx = sx + Math.cos(eddy.back) * eddy.size * 0.5 * p + Math.cos(across) * eddy.size * 0.45 * p
            const cy = sy + Math.sin(eddy.back) * eddy.size * 0.5 * p + Math.sin(across) * eddy.size * 0.45 * p
            const spin = eddy.back + eddy.side * p * 2.6
            ctx.strokeStyle = `rgba(200, 235, 255, ${0.6 * (1 - p)})`
            ctx.lineWidth = Math.max(1.2, eddy.size * 0.09 * (1 - p * 0.5))
            ctx.beginPath()
            ctx.arc(cx, cy, eddy.size * (0.2 + 0.5 * p), spin, spin + EDDY_CURL * eddy.side, eddy.side < 0)
            ctx.stroke()
        }
    }
}
