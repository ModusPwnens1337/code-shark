import { appendFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseHookPayload, sessionFileName, toHookRecord } from '@/src/features/hook/hookRecord.mapper'
import { findProjectRoot } from '@/src/features/project/projectRoot.mapper'
import { DATA_FOLDER } from '@/src/features/project/project.types'
import { ensureDataFolder } from '@/src/utility/dataFolder.utility'
import { readStdin } from '@/src/utility/stdin.utility'

function projectFromArgs(args: string[]): string {
    const flag = args.indexOf('--project')
    return flag >= 0 && args[flag + 1] ? resolve(args[flag + 1]) : findProjectRoot(process.cwd(), existsSync)
}

export async function runHook(args: string[]): Promise<void> {
    try {
        const payload = parseHookPayload(await readStdin())
        if (!payload) return
        const sessionsDir = ensureDataFolder(join(projectFromArgs(args), DATA_FOLDER), 'sessions')
        appendFileSync(join(sessionsDir, sessionFileName(payload)), `${JSON.stringify(toHookRecord(payload, Date.now()))}\n`)
    } catch {
        process.exitCode = 0
    }
}
