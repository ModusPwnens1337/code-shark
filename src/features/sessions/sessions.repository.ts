import { SessionFile } from '@/src/features/sessions/sessions.types'

export interface SessionsRepository {
    listSessionFiles(): Promise<SessionFile[]>
    readFrom(sessionId: string, byteOffset: number): Promise<Buffer>
}
