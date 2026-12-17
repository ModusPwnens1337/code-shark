import { connectLive } from './liveStream.browser.mjs'
import { SharkDirector } from './sharkDirector.browser.mjs'
import { resetMarks } from './oceanLayout.browser.mjs'

const MAX_LOG_ENTRIES = 80
const LIVE_SECONDS = 20
const TOOLS_WITH_RESULT_CAPTIONS = ['Grep', 'Glob', 'Edit', 'MultiEdit']
const EDIT_TOOLS = ['Edit', 'MultiEdit', 'Write']

function deservesCaption(event) {
    return event.kind !== 'toolEnd' || Boolean(event.testResult) || TOOLS_WITH_RESULT_CAPTIONS.includes(event.tool)
}

function clock(ts) {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
}

function speaker(event) {
    if (!event.agentId) return event.agent ?? 'Claude'
    return `baby shark · ${event.agentType ?? 'subagent'}`
}

function pinnedSessionFromUrl() {
    return new URLSearchParams(window.location.search).get('session') || null
}

function pinTip(pinnedId, title) {
    if (pinnedId) return `Pinned to: ${title ?? 'this session'}\nOther sessions are ignored.\nClick to unpin.`
    const following = title ? `Following: ${title}\n` : ''
    return `${following}The shark moves to another session when it gets a new prompt, or after this one is quiet for 30 seconds.\nClick to stay on this one.`
}

export class LiveView {
    constructor(ocean, shark, effects, onFocus) {
        this.ocean = ocean
        this.shark = shark
        this.pinnedSessionId = pinnedSessionFromUrl()
        this.director = new SharkDirector(ocean, shark, this.pinnedSessionId)
        this.effects = effects
        this.onFocus = onFocus
        this.onFirstEvent = null
        this.onFocusChange = null
        this.onMap = null
        this.onEdit = null
        this.onReview = null
        this.onRestore = null
        this.onCode = null
        this.onReset = null
        this.lastFocus = null
        this.paused = false
        this.connected = false
        this.caption = document.getElementById('caption')
        this.log = document.getElementById('log-list')
        this.status = document.getElementById('status')
        this.pinButton = document.getElementById('pin')
        this.pinButton.addEventListener('click', () => this.togglePin())
        this.pinButton.addEventListener('mouseenter', () => this.showPinTitle())
        this.showPin()
    }

    togglePin() {
        const sessionId = this.pinnedSessionId ? null : this.director.sessionId
        if (!this.pinnedSessionId && !sessionId) return
        this.pinnedSessionId = sessionId
        this.director.pinnedSessionId = this.paused ? null : sessionId
        const url = new URL(window.location.href)
        if (sessionId) url.searchParams.set('session', sessionId)
        else url.searchParams.delete('session')
        history.replaceState(null, '', url)
        this.showPin()
    }

    showPin() {
        const id = this.pinnedSessionId
        this.pinButton.setAttribute('aria-pressed', String(Boolean(id)))
        this.pinButton.textContent = id ? 'Pinned' : 'Pin'
        this.pinButton.dataset.tip = pinTip(id, null)
        this.showPinTitle()
    }

    async showPinTitle() {
        const id = this.pinnedSessionId
        const following = id ?? this.director.sessionId
        if (!following) return
        const response = await fetch('/api/sessions').catch(() => null)
        const sessions = response?.ok ? await response.json() : []
        const title = sessions.find((session) => session.sessionId === following)?.title?.replace(/^New task: /, '') ?? null
        if (this.pinnedSessionId === id) this.pinButton.dataset.tip = pinTip(id, title)
    }

    resetStage() {
        this.director = new SharkDirector(this.ocean, this.shark, this.paused ? null : this.pinnedSessionId)
        this.lastFocus = null
        this.log.replaceChildren()
        this.caption.hidden = true
        this.onReset?.()
    }

    setPaused(paused) {
        this.paused = paused
        this.director.pinnedSessionId = paused ? null : this.pinnedSessionId
        this.setStatus(this.connected)
        if (!paused) this.resumeLive()
    }

    resumeLive() {
        const sessionId = this.pinnedSessionId ?? this.restoredSessionId
        this.restoredSessionId = null
        if (!sessionId) return
        this.director.sessionId = sessionId
        this.restore(sessionId)
    }

    connect() {
        if (this.pinnedSessionId) this.restore(this.pinnedSessionId)
        connectLive({
            onEvent: (event) => this.receive(event),
            onLatest: (event) => this.showLatest(event),
            onStatus: (connected) => this.setStatus(connected),
        })
    }

    restore(sessionId) {
        if (this.restoredSessionId === sessionId) return
        if (this.restoredSessionId) {
            resetMarks(this.ocean)
            this.onReset?.()
        }
        this.restoredSessionId = sessionId
        this.onRestore?.(sessionId)
    }

    showLatest(event) {
        if (this.paused || this.director.lastEventAt > -Infinity) return
        if (this.pinnedSessionId && event.sessionId !== this.pinnedSessionId) return
        this.restore(event.sessionId)
        this.director.sessionId ??= event.sessionId
        this.showCaption(event)
    }

    isActive(t) {
        return t - this.director.lastEventAt < LIVE_SECONDS
    }

    receive(event) {
        if (!this.paused) this.present(event, performance.now() / 1000)
    }

    present(event, t, quiet = false) {
        if (event.kind === 'subagentStop' && !this.director.babies.has(event.agentId)) return
        if (!this.director.accepts(event, t)) return
        if (!this.paused) this.restore(event.sessionId)
        const { node, cues } = this.director.handle(event, t)
        if (!quiet) this.effects.apply(cues, t)
        if (this.director.focus && this.director.focus !== this.lastFocus) {
            this.lastFocus = this.director.focus
            if (!quiet) this.onFocusChange?.(this.lastFocus)
        }
        if (event.kind === 'toolEnd' && EDIT_TOOLS.includes(event.tool)) this.onEdit?.(event.targets)
        if (event.mapName && event.kind === 'toolEnd') this.onMap?.(event.mapName, quiet)
        if (event.reviewName && event.kind === 'toolEnd') this.onReview?.(event.reviewName, quiet)
        if (event.testResult && node?.shell) node.testResult = event.testResult
        if (!quiet && node && event.kind === 'toolEnd') this.onCode?.(event, node)
        if (deservesCaption(event)) this.showCaption(event)
        this.addLogEntry(event, node)
        if (this.onFirstEvent) {
            this.onFirstEvent()
            this.onFirstEvent = null
        }
    }

    showCaption(event) {
        this.caption.querySelector('.text').textContent = event.caption
        this.caption.querySelector('.who').textContent = speaker(event)
        this.caption.classList.toggle('baby', Boolean(event.agentId))
        this.caption.hidden = false
        this.caption.classList.remove('flash')
        requestAnimationFrame(() => this.caption.classList.add('flash'))
    }

    addLogEntry(event, node) {
        const item = document.createElement('li')
        item.className = `kind-${event.kind}${event.agentId ? ' baby' : ''}`
        const time = document.createElement('time')
        time.textContent = clock(event.ts)
        const text = document.createElement('span')
        text.textContent = event.caption
        item.append(time, text)
        if (node) {
            item.tabIndex = 0
            item.title = node.path
            item.addEventListener('click', () => this.onFocus(node))
            item.addEventListener('keydown', (e) => e.key === 'Enter' && this.onFocus(node))
        }
        this.log.prepend(item)
        while (this.log.children.length > MAX_LOG_ENTRIES) this.log.lastElementChild.remove()
    }

    setStatus(connected) {
        this.connected = connected
        const state = this.paused ? 'replay' : connected ? 'live' : 'offline'
        this.status.dataset.state = state
        this.status.querySelector('span').textContent = { replay: 'Replay', live: 'Live', offline: 'Reconnecting' }[state]
    }
}
