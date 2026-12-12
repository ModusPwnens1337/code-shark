import { ReplayPlayer } from './replayPlayer.browser.mjs'
import { resetMarks } from './oceanLayout.browser.mjs'

const SCRUB_STEPS = 1000
const PAST = 1000

function clockLength(seconds) {
    const whole = Math.round(seconds)
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

function startedAt(ts) {
    return new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
}

export class ReplayView {
    constructor(live, ocean, flyTo) {
        this.live = live
        this.ocean = ocean
        this.flyTo = flyTo
        this.player = null
        this.onStart = null
        this.list = document.getElementById('dive-list')
        this.bar = document.getElementById('player')
        this.playButton = document.getElementById('play')
        this.scrub = document.getElementById('scrub')
        this.time = document.getElementById('replay-time')
        this.speedButtons = [...this.bar.querySelectorAll('[data-speed]')]
        this.bind()
    }

    get active() {
        return this.player !== null
    }

    bind() {
        this.playButton.addEventListener('click', () => this.togglePlay())
        this.scrub.addEventListener('input', () => this.seek(Number(this.scrub.value) / SCRUB_STEPS))
        document.getElementById('exit-replay').addEventListener('click', () => this.exit())
        for (const button of this.speedButtons) button.addEventListener('click', () => this.setSpeed(Number(button.dataset.speed)))
    }

    async refreshList() {
        const sessions = await (await fetch('/api/sessions')).json()
        this.list.replaceChildren(...sessions.map((session) => this.listItem(session)))
    }

    listItem(session) {
        const item = document.createElement('li')
        const button = document.createElement('button')
        button.type = 'button'
        const title = document.createElement('strong')
        title.textContent = session.title ?? `Session ${session.sessionId.slice(0, 8)}`
        const meta = document.createElement('span')
        const length = clockLength((session.updatedAt - session.startedAt) / 1000)
        meta.textContent = `${startedAt(session.startedAt)} · ${length} · ${session.toolCount} tool calls`
        button.append(title, meta)
        button.addEventListener('click', () => this.start(session.sessionId))
        item.append(button)
        return item
    }

    resetOcean() {
        resetMarks(this.ocean)
        this.live.resetStage()
    }

    async start(sessionId) {
        const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`)
        if (!response.ok) return
        this.live.setPaused(true)
        this.resetOcean()
        this.player = new ReplayPlayer(await response.json())
        this.player.play()
        this.setSpeed(this.player.speed)
        this.bar.hidden = false
        document.body.classList.add('replaying')
        this.onStart?.()
    }

    exit() {
        this.player = null
        this.resetOcean()
        this.live.setPaused(false)
        this.bar.hidden = true
        document.body.classList.remove('replaying')
    }

    togglePlay() {
        if (!this.player) return
        if (this.player.playing) this.player.playing = false
        else this.applySeek(this.player.play())
        this.render()
    }

    setSpeed(speed) {
        if (!this.player) return
        this.player.speed = speed
        for (const button of this.speedButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.speed) === speed))
    }

    seek(fraction) {
        if (!this.player) return
        this.applySeek(this.player.seek(fraction * this.player.duration))
        this.render()
    }

    applySeek(result) {
        if (!result) return
        const t = performance.now() / 1000
        if (result.rewind) this.resetOcean()
        for (const event of result.events) this.live.present(event, t - PAST, true)
        if (this.live.director.focus) this.flyTo(this.live.director.focus)
    }

    update(t, dt) {
        if (!this.player) return
        for (const event of this.player.advance(dt)) this.live.present(event, t)
        this.render()
    }

    render() {
        const { cursor, duration, playing } = this.player
        this.scrub.value = String(duration ? Math.round((cursor / duration) * SCRUB_STEPS) : SCRUB_STEPS)
        this.time.textContent = `${clockLength(cursor)} / ${clockLength(duration)}`
        this.playButton.textContent = playing ? 'Pause' : 'Play'
    }
}
