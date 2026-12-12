import { SessionsRepository } from '@/src/features/sessions/sessions.repository'
import { SessionFile } from '@/src/features/sessions/sessions.types'

export class MockSessionsRepository implements SessionsRepository {
    private readonly contents = new Map<string, Buffer>()

    append(sessionId: string, text: string): void {
        this.contents.set(sessionId, Buffer.concat([this.contents.get(sessionId) ?? Buffer.alloc(0), Buffer.from(text, 'utf8')]))
    }

    replace(sessionId: string, text: string): void {
        this.contents.set(sessionId, Buffer.from(text, 'utf8'))
    }

    async listSessionFiles(): Promise<SessionFile[]> {
        return [...this.contents].map(([sessionId, buffer]) => ({ sessionId, size: buffer.length }))
    }

    async readFrom(sessionId: string, byteOffset: number): Promise<Buffer> {
        return (this.contents.get(sessionId) ?? Buffer.alloc(0)).subarray(byteOffset)
    }
}
