import { open, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { SessionsRepository } from '@/src/features/sessions/sessions.repository'
import { SessionFile } from '@/src/features/sessions/sessions.types'

const SESSION_FILE = /^([\w-]+)\.jsonl$/

export class SessionsDataSource implements SessionsRepository {
    constructor(private readonly sessionsDir: string) {}

    async listSessionFiles(): Promise<SessionFile[]> {
        let names: string[]
        try {
            names = await readdir(this.sessionsDir)
        } catch {
            return []
        }
        const files = await Promise.all(names.map((name) => this.describe(name)))
        return files.filter((file): file is SessionFile => file !== null)
    }

    async readFrom(sessionId: string, byteOffset: number): Promise<Buffer> {
        const handle = await open(this.pathFor(sessionId), 'r')
        try {
            const { size } = await handle.stat()
            const length = Math.max(0, size - byteOffset)
            const buffer = Buffer.alloc(length)
            await handle.read(buffer, 0, length, byteOffset)
            return buffer
        } finally {
            await handle.close()
        }
    }

    private async describe(name: string): Promise<SessionFile | null> {
        const match = SESSION_FILE.exec(name)
        if (!match) return null
        try {
            return { sessionId: match[1], size: (await stat(join(this.sessionsDir, name))).size }
        } catch {
            return null
        }
    }

    private pathFor(sessionId: string): string {
        if (!/^[\w-]+$/.test(sessionId)) throw new Error(`Not a session id: ${sessionId}`)
        return join(this.sessionsDir, `${sessionId}.jsonl`)
    }
}
