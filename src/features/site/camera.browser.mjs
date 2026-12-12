export const WORLD_SIZE = 4000

function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

export class Camera {
    constructor() {
        this.x = WORLD_SIZE / 2
        this.y = WORLD_SIZE / 2
        this.k = 0.2
        this.w = 1
        this.h = 1
        this.flight = null
    }

    resize(w, h) {
        this.w = w
        this.h = h
    }

    toScreen(wx, wy) {
        return [(wx - this.x) * this.k + this.w / 2, (wy - this.y) * this.k + this.h / 2]
    }

    toWorld(sx, sy) {
        return [(sx - this.w / 2) / this.k + this.x, (sy - this.h / 2) / this.k + this.y]
    }

    fitK(node, pad = 1.15) {
        return Math.min(this.w, this.h) / (2 * node.r * pad)
    }

    zoomAt(sx, sy, factor, limits) {
        const [wx, wy] = this.toWorld(sx, sy)
        this.k = Math.min(limits[1], Math.max(limits[0], this.k * factor))
        this.x = wx - (sx - this.w / 2) / this.k
        this.y = wy - (sy - this.h / 2) / this.k
        this.flight = null
    }

    flyTo(x, y, k, duration = 1100, now = performance.now()) {
        const from = { x: this.x, y: this.y, k: this.k }
        const dist = Math.hypot(x - from.x, y - from.y)
        const spanK = Math.min(this.w, this.h) / Math.max(dist * 1.6, 1)
        const dip = Math.max(0, Math.log(Math.min(from.k, k) / spanK))
        this.flight = { from, to: { x, y, k }, dip, start: now, duration }
    }

    flyToNode(node, pad = 1.15, duration = 1100) {
        this.flyTo(node.x, node.y, this.fitK(node, pad), duration)
    }

    update(now) {
        const f = this.flight
        if (!f) return
        const t = Math.min(1, (now - f.start) / f.duration)
        const e = easeInOutCubic(t)
        this.x = f.from.x + (f.to.x - f.from.x) * e
        this.y = f.from.y + (f.to.y - f.from.y) * e
        this.k = Math.exp(Math.log(f.from.k) + (Math.log(f.to.k) - Math.log(f.from.k)) * e - f.dip * Math.sin(Math.PI * e))
        if (t >= 1) this.flight = null
    }

    follow(x, y, dt, strength = 2.5) {
        if (this.flight) return
        const a = 1 - Math.exp(-dt * strength)
        this.x += (x - this.x) * a
        this.y += (y - this.y) * a
    }
}
