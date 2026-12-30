import { appendFileSync, existsSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { detectAgent, parseAgentName, toClaudeRecords } from '@/src/features/hook/agentPayload.mapper'
import { parseHookPayload, sessionFileName, toHookRecord } from '@/src/features/hook/hookRecord.mapper'
import { JsonObject, text } from '@/src/features/hook/hook.types'
import { findProjectRoot } from '@/src/features/project/projectRoot.mapper'
import { DATA_FOLDER } from '@/src/features/project/project.types'
import { ensureDataFolder } from '@/src/utility/dataFolder.utility'
import { readStdin } from '@/src/utility/stdin.utility'

const MAX_READ_BYTES = 2_000_000

function flag(args: string[], name: string): string | undefined {
    const at = args.indexOf(name)
    return at >= 0 ? args[at + 1] : undefined
}

function readText(path: string): string | null {
    try {
        return statSync(path).size > MAX_READ_BYTES ? null : readFileSync(path, 'utf8')
    } catch {
        return null
    }
}

function serverNames(path: string, key: string): string[] {
    const config = readText(path)
    if (!config) return []
    try {
        return Object.keys(JSON.parse(config)[key] ?? {})
    } catch {
        return []
    }
}

function copilotMcpServers(cwd: string): string[] {
    const copilotHome = process.env.COPILOT_HOME ?? join(homedir(), '.copilot')
    return [...serverNames(join(copilotHome, 'mcp-config.json'), 'mcpServers'), ...serverNames(join(cwd, '.mcp.json'), 'mcpServers'), ...serverNames(join(cwd, '.vscode', 'mcp.json'), 'servers')]
}

function projectFor(args: string[], cwd: string): string | null {
    const given = flag(args, '--project')
    if (given) return resolve(given)
    const root = findProjectRoot(cwd, existsSync)
    return existsSync(join(root, DATA_FOLDER)) ? root : null
}

function record(payload: JsonObject, args: string[]): void {
    const installedFor = parseAgentName(flag(args, '--agent'))
    const agent = detectAgent(payload, installedFor)
    if (installedFor && installedFor !== agent) return
    const cwd = text(payload.cwd) ?? process.cwd()
    const project = projectFor(args, cwd)
    if (!project) return
    const sessionsDir = ensureDataFolder(join(project, DATA_FOLDER), 'sessions')
    const ts = Date.now()
    for (const shaped of toClaudeRecords(agent, payload, readText, () => copilotMcpServers(cwd))) {
        appendFileSync(join(sessionsDir, sessionFileName(shaped)), `${JSON.stringify(toHookRecord({ ...shaped, agent }, ts))}\n`)
    }
}

export async function runHook(args: string[]): Promise<void> {
    try {
        const payload = parseHookPayload(await readStdin())
        if (payload) record(payload, args)
    } catch {
        process.exitCode = 0
    }
}
