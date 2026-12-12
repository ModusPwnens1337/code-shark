import { join, relative } from 'node:path'
import { SessionsDataSource } from '@/src/features/sessions/sessions.dataSource'
import { SessionsService } from '@/src/features/sessions/sessions.service'
import { codeSharkEnvironment } from '@/src/utility/environment.utility'

export function createSessionsService(): SessionsService {
    const { dataDir, baseDir } = codeSharkEnvironment()
    return new SessionsService(new SessionsDataSource(join(dataDir, 'sessions')), baseDir, relative(baseDir, dataDir))
}
