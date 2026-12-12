import { Shark } from './shark.browser.mjs'
import { cuesFor, isSearchEvent, noteShellVisit, pulseTarget, shoreShell } from './seaCues.browser.mjs'

const SESSION_IDLE_SECONDS = 30
const BABY_LINGER_SECONDS = 2.5
const MAX_PULSED_TARGETS = 60

export function findNode(ocean, path) {
    let current = path
    while (current) {
        const node = ocean.files.get(current) ?? ocean.dirs.get(current)
        if (node) return node
        const cut = current.lastIndexOf('/')
        if (cut < 0) return null
        current = current.slice(0, cut)
    }
    return null
}

export class SharkDirector {
    constructor(ocean, mainShark, pinnedSessionId = null) {
        this.ocean = ocean
        this.mainShark = mainShark
        this.pinnedSessionId = pinnedSessionId
        this.babies = new Map()
        this.sessionId = null
        this.lastEventAt = -Infinity
        this.mainMovedAt = -Infinity
        this.focus = null
        this.searches = new Map()
    }

    accepts(event, t) {
        if (this.pinnedSessionId) return event.sessionId === this.pinnedSessionId
        if (!this.sessionId || event.sessionId === this.sessionId) return true
        return event.kind === 'prompt' || t - this.lastEventAt > SESSION_IDLE_SECONDS
    }

    sharkFor(event) {
        if (!event.agentId) return this.mainShark
        if (!this.babies.has(event.agentId)) this.spawnBaby(event.agentId, event.agentType)
        return this.babies.get(event.agentId).shark
    }

    spawnBaby(agentId, agentType) {
        const shark = new Shark(this.mainShark.x, this.mainShark.y)
        shark.angle = this.mainShark.angle
        this.babies.set(agentId, { shark, agentType: agentType ?? 'subagent', leftAt: null, spawnedAt: this.lastEventAt })
    }

    get leadBaby() {
        const working = [...this.babies.values()].filter((baby) => baby.leftAt === null && baby.spawnedAt >= this.mainMovedAt)
        return working.at(-1)?.shark ?? null
    }

    sendBabyHome(agentId, t) {
        const baby = this.babies.get(agentId)
        if (!baby) return
        baby.leftAt = t
        baby.shark.swimTo(this.mainShark.x, this.mainShark.y, 0)
    }

    removeFinishedBabies(t) {
        for (const [agentId, baby] of this.babies) {
            if (baby.leftAt !== null && t - baby.leftAt > BABY_LINGER_SECONDS) this.babies.delete(agentId)
        }
    }

    resolveTargets(event) {
        return event.targets
            .map((target) => ({ target, node: (!target.outside && findNode(this.ocean, target.path)) || shoreShell(this.ocean, target.path) }))
            .filter((hit) => hit.node)
    }

    handle(event, t) {
        if (!this.accepts(event, t)) return { accepted: false, node: null, cues: [] }
        this.sessionId = event.sessionId
        this.lastEventAt = t
        if (event.spawnedAgentId && !this.babies.has(event.spawnedAgentId)) this.spawnBaby(event.spawnedAgentId)
        if (event.kind === 'subagentStop' && event.agentId) this.sendBabyHome(event.agentId, t)
        const hits = this.resolveTargets(event)
        const visit = !isSearchEvent(event)
        hits.slice(0, MAX_PULSED_TARGETS).forEach((hit) => pulseTarget(hit.node, hit.target, t, visit))
        if (event.kind === 'toolStart') hits.filter((hit) => hit.node.shell).forEach((hit) => noteShellVisit(hit.node, hit.target.path, t))
        const cues = cuesFor(event, hits, this.ocean, this.searches, t)
        const first = cues.find((cue) => cue.type === 'sparkle')?.node ?? hits[0]?.node ?? null
        if (first && event.kind === 'toolStart') {
            this.sharkFor(event).swimTo(first.x, first.y, first.r)
            if (!event.agentId) {
                this.focus = first
                this.mainMovedAt = t
            }
        }
        return { accepted: true, node: first, cues }
    }
}
