import { parseSharkEvent } from '@/src/features/sessions/sessionEvents.mapper'
import { SessionsRepository } from '@/src/features/sessions/sessions.repository'
import {
    DEFAULT_SHARK_FOLDER,
    LATEST_TAIL_BYTES,
    RESULT_CAPTION_TOOLS,
    SessionFile,
    SessionSummary,
    SharkEvent,
    SharkEventKind,
} from '@/src/features/sessions/sessions.types'

const NEWLINE = 0x0a

function hasCaptionWorthShowing(event: SharkEvent): boolean {
    if (event.agentId !== null) return false
    return event.kind !== SharkEventKind.ToolEnd || RESULT_CAPTION_TOOLS.includes(event.tool ?? '')
}

function summarize(sessionId: string, events: SharkEvent[]): SessionSummary | null {
    if (!events.length) return null
    return {
        sessionId,
        title: events.find((event) => event.kind === SharkEventKind.Prompt)?.caption ?? null,
        startedAt: events[0].ts,
        updatedAt: events[events.length - 1].ts,
        eventCount: events.length,
        toolCount: events.filter((event) => event.kind === SharkEventKind.ToolStart).length,
    }
}

export class SessionsService {
    private readonly offsets = new Map<string, number>()

    private tailing = false

    constructor(
        private readonly repository: SessionsRepository,
        private readonly baseDir: string,
        private readonly sharkFolder: string = DEFAULT_SHARK_FOLDER,
    ) {}

    async startTailing(): Promise<void> {
        for (const file of await this.repository.listSessionFiles()) this.offsets.set(file.sessionId, file.size)
        this.tailing = true
    }

    async poll(): Promise<SharkEvent[]> {
        if (!this.tailing) await this.startTailing()
        const events: SharkEvent[] = []
        for (const file of await this.repository.listSessionFiles()) events.push(...(await this.readNewEvents(file)))
        return events.sort((a, b) => a.ts - b.ts)
    }

    async listSessions(): Promise<SessionSummary[]> {
        const files = await this.repository.listSessionFiles()
        const summaries = await Promise.all(files.map(async (file) => summarize(file.sessionId, await this.readAllEvents(file.sessionId))))
        return summaries.filter((summary): summary is SessionSummary => summary !== null).sort((a, b) => b.updatedAt - a.updatedAt)
    }

    async getSessionEvents(sessionId: string): Promise<SharkEvent[]> {
        const files = await this.repository.listSessionFiles()
        if (!files.some((file) => file.sessionId === sessionId)) return []
        return this.readAllEvents(sessionId)
    }

    async latestEvent(): Promise<SharkEvent | null> {
        const files = await this.repository.listSessionFiles()
        const latest = await Promise.all(files.map((file) => this.lastCaptionedEvent(file)))
        return latest.filter((event): event is SharkEvent => event !== null).sort((a, b) => b.ts - a.ts)[0] ?? null
    }

    private async lastCaptionedEvent(file: SessionFile): Promise<SharkEvent | null> {
        const start = Math.max(0, file.size - LATEST_TAIL_BYTES)
        const chunk = await this.repository.readFrom(file.sessionId, start)
        const from = start === 0 ? 0 : chunk.indexOf(NEWLINE) + 1
        const to = chunk.lastIndexOf(NEWLINE) + 1
        if (to <= from) return null
        const events = this.parseLines(file.sessionId, chunk.subarray(from, to), start + from)
        return events.reverse().find(hasCaptionWorthShowing) ?? null
    }

    private async readAllEvents(sessionId: string): Promise<SharkEvent[]> {
        const chunk = await this.repository.readFrom(sessionId, 0)
        return this.parseLines(sessionId, chunk.subarray(0, chunk.lastIndexOf(NEWLINE) + 1), 0)
    }

    private async readNewEvents(file: SessionFile): Promise<SharkEvent[]> {
        const known = this.offsets.get(file.sessionId) ?? 0
        const offset = file.size < known ? 0 : known
        if (offset !== known) this.offsets.set(file.sessionId, offset)
        if (file.size <= offset) return []
        const chunk = await this.repository.readFrom(file.sessionId, offset)
        const complete = chunk.lastIndexOf(NEWLINE) + 1
        if (complete === 0) return []
        this.offsets.set(file.sessionId, offset + complete)
        return this.parseLines(file.sessionId, chunk.subarray(0, complete), offset)
    }

    private parseLines(sessionId: string, chunk: Buffer, startOffset: number): SharkEvent[] {
        const events: SharkEvent[] = []
        let lineStart = 0
        while (lineStart < chunk.length) {
            const lineEnd = chunk.indexOf(NEWLINE, lineStart)
            const line = chunk.subarray(lineStart, lineEnd).toString('utf8')
            const event = line.trim() ? parseSharkEvent(line, `${sessionId}:${startOffset + lineStart}`, this.baseDir, this.sharkFolder) : null
            if (event) events.push(event)
            lineStart = lineEnd + 1
        }
        return events
    }
}
