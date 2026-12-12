export const MAX_GAP_SECONDS = 2.5
export const SPEEDS = [1, 4, 16]

export function buildTimeline(events) {
    let at = 0
    return events.map((event, i) => {
        if (i) at += Math.min(Math.max((event.ts - events[i - 1].ts) / 1000, 0), MAX_GAP_SECONDS)
        return { event, at }
    })
}

export class ReplayPlayer {
    constructor(events) {
        this.timeline = buildTimeline(events)
        this.duration = this.timeline.length ? this.timeline[this.timeline.length - 1].at : 0
        this.cursor = 0
        this.index = 0
        this.playing = false
        this.speed = SPEEDS[0]
    }

    get ended() {
        return this.index >= this.timeline.length
    }

    takeUntil(time) {
        const due = []
        while (this.index < this.timeline.length && this.timeline[this.index].at <= time) due.push(this.timeline[this.index++].event)
        return due
    }

    advance(dt) {
        if (!this.playing) return []
        this.cursor = Math.min(this.duration, this.cursor + dt * this.speed)
        const due = this.takeUntil(this.cursor)
        if (this.ended) this.playing = false
        return due
    }

    seek(time) {
        const target = Math.min(this.duration, Math.max(0, time))
        const rewind = target < this.cursor
        if (rewind) this.index = 0
        this.cursor = target
        return { rewind, events: this.takeUntil(target) }
    }

    play() {
        const restart = this.ended ? this.seek(0) : null
        this.playing = true
        return restart
    }
}
