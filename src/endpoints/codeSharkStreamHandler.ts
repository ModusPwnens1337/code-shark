import { IncomingMessage, ServerResponse } from 'node:http'
import { createSessionsService } from '@/src/features/sessions/sessions.factory'
import { SessionsService } from '@/src/features/sessions/sessions.service'
import { STREAM_HEARTBEAT_MS, STREAM_POLL_MS, SharkEvent } from '@/src/features/sessions/sessions.types'

const clients = new Set<ServerResponse>()
let service: SessionsService | null = null
let pollTimer: NodeJS.Timeout | null = null
let heartbeatTimer: NodeJS.Timeout | null = null
let polling = false

function broadcast(event: SharkEvent): void {
    const frame = `id: ${event.id}\ndata: ${JSON.stringify(event)}\n\n`
    for (const client of clients) client.write(frame)
}

async function pollOnce(): Promise<void> {
    if (polling || !service) return
    polling = true
    try {
        for (const event of await service.poll()) broadcast(event)
    } catch (error) {
        process.stderr.write(`Session poll failed: ${error instanceof Error ? error.message : String(error)}\n`)
    } finally {
        polling = false
    }
}

async function startPolling(): Promise<void> {
    if (pollTimer) return
    service = createSessionsService()
    await service.startTailing()
    pollTimer = setInterval(pollOnce, STREAM_POLL_MS)
    heartbeatTimer = setInterval(() => clients.forEach((client) => client.write(': heartbeat\n\n')), STREAM_HEARTBEAT_MS)
}

function stopPollingWhenIdle(): void {
    if (clients.size || !pollTimer) return
    clearInterval(pollTimer)
    if (heartbeatTimer) clearInterval(heartbeatTimer)
    pollTimer = null
    heartbeatTimer = null
    service = null
}

async function sendLatest(res: ServerResponse): Promise<void> {
    const latest = await service?.latestEvent()
    if (latest) res.write(`event: latest\ndata: ${JSON.stringify(latest)}\n\n`)
}

export async function streamHandler(req: IncomingMessage, res: ServerResponse): Promise<void> {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' })
    res.write(': connected\n\n')
    clients.add(res)
    req.on('close', () => {
        clients.delete(res)
        stopPollingWhenIdle()
    })
    await startPolling()
    await sendLatest(res)
}
