import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, sep } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { startServer } from '@/src/endpoints/codeSharkServer'
import { createOceanMapService } from '@/src/features/oceanMap/oceanMap.factory'
import { createTreasureMapsService } from '@/src/features/treasureMaps/treasureMaps.factory'
import { checkMap, checkReview } from '@/src/features/treasureMaps/treasureCheck.mapper'
import { runHook } from '@/src/features/hook/hook.service'
import { SetupDataSource } from '@/src/features/setup/setup.dataSource'
import { SetupService } from '@/src/features/setup/setup.service'
import { SetupStep } from '@/src/features/setup/setup.types'
import { HOOK_COMMAND_PATH, HOOK_FILE, installHook } from '@/src/utility/hookInstall.utility'
import { toPosixPath } from '@/src/utility/posixPath.utility'
import { defaultFolders, folderLines, toRoots, toggleFolders } from '@/src/features/setup/folderChoice.mapper'
import { CONFIG_FILE, WHOLE_PROJECT } from '@/src/features/project/project.types'
import { agentLines, defaultAgents, parseAgents, toggleAgents } from '@/src/features/setup/agentChoice.mapper'
import { AgentName } from '@/src/features/hook/hook.types'
import { ensureDataFolder } from '@/src/utility/dataFolder.utility'
import { codeSharkEnvironment, resetEnvironment } from '@/src/utility/environment.utility'
import { packageRoot, packageVersion } from '@/src/utility/packageRoot.utility'

const USAGE = `Code Shark: watch your AI agent swim through your code.

Usage: codeshark <command>

  start [--port N]              Map the project and open the ocean at http://localhost:7777
  init [--yes] [--roots a,b] [--agent claude,copilot,codex]
                                Choose the folders to map and the agents to watch
  uninstall [--yes]             Remove the hook and commands that init added
  check <slug>                  Check a treasure map or review file the agent wrote
  index                         Rebuild the map of the code
  hook                          Record one hook event from stdin (the agent runs this)
  --version, -v                 Print the version
`

function say(text: string): void {
    process.stdout.write(`${text}\n`)
}

function flagValue(args: string[], flag: string): string | undefined {
    const at = args.indexOf(flag)
    return at >= 0 ? args[at + 1] : undefined
}

async function ask(question: string): Promise<string> {
    const prompt = createInterface({ input: process.stdin, output: process.stdout })
    const answer = await prompt.question(question)
    prompt.close()
    return answer.trim()
}

async function confirm(question: string): Promise<boolean> {
    if (!process.stdin.isTTY) return false
    return /^y(es)?$/i.test(await ask(`${question} [y/N] `))
}

async function chooseRoots(args: string[]): Promise<string[]> {
    const given = flagValue(args, '--roots')
    if (given) return given.split(',').map((root) => root.trim()).filter(Boolean)
    const environment = codeSharkEnvironment()
    const surveys = await createOceanMapService().surveyFolders()
    if (!surveys.length) return [WHOLE_PROJECT]
    let chosen = defaultFolders(surveys, existsSync(join(environment.baseDir, CONFIG_FILE)) ? environment.roots : null)
    if (args.includes('--yes') || !process.stdin.isTTY) return toRoots(surveys, chosen)
    for (;;) {
        say('\nWhich folders should Code Shark map?')
        folderLines(surveys, chosen).forEach(say)
        const answer = await ask('Type numbers to switch folders on or off, or press Enter to keep these: ')
        if (!answer) return toRoots(surveys, chosen)
        chosen = toggleFolders(surveys, chosen, answer)
    }
}

async function chooseAgents(args: string[]): Promise<AgentName[]> {
    const given = flagValue(args, '--agent')
    if (given) return parseAgents(given)
    let chosen = defaultAgents(homedir(), existsSync)
    if (args.includes('--yes') || !process.stdin.isTTY) return [...chosen]
    for (;;) {
        say('\nWhich agents should Code Shark watch?')
        agentLines(chosen).forEach(say)
        const answer = await ask('Type numbers to switch agents on or off, or press Enter to keep these: ')
        if (!answer) return [...chosen]
        chosen = toggleAgents(chosen, answer)
    }
}

async function index(): Promise<void> {
    const built = await createOceanMapService().buildIndex()
    say(`Mapped ${built.files} files and ${built.symbols} functions and classes in ${built.ms}ms`)
}

function refreshHook(): void {
    try {
        installHook(packageRoot())
    } catch {
        say('The hook is not built yet, so agent sessions will not be recorded. Run npm run bundle.')
    }
}

async function start(args: string[]): Promise<void> {
    if (flagValue(args, '--port')) process.env.PORT = flagValue(args, '--port')
    const environment = codeSharkEnvironment()
    ensureDataFolder(environment.dataDir)
    say(`Project: ${environment.baseDir}`)
    refreshHook()
    if (!existsSync(join(environment.dataDir, 'index.json'))) await index()
    const port = await startServer(environment.port)
    say(`Code Shark is swimming at http://localhost:${port}`)
}

function hookPath(): string {
    return process.platform === 'win32' ? `${toPosixPath(homedir())}/.codeshark/${HOOK_FILE}` : HOOK_COMMAND_PATH
}

function setupService(): SetupService {
    const root = packageRoot()
    installHook(root)
    const { baseDir } = codeSharkEnvironment()
    return new SetupService(new SetupDataSource(), { projectDir: baseDir, homeDir: homedir(), nodePath: 'node', hookScript: hookPath(), skillsDir: join(root, 'plugin', 'skills'), windows: process.platform === 'win32' })
}

async function applyWithConsent(steps: SetupStep[], args: string[], done: string): Promise<boolean> {
    const { baseDir } = codeSharkEnvironment()
    if (!steps.length) {
        say('Nothing to change.')
        return false
    }
    say(`\nIn ${baseDir}, Code Shark will:`)
    new Set(steps.map((step) => step.summary)).forEach((summary) => say(`  ${summary}`))
    if (!args.includes('--yes') && !(await confirm('Go ahead?'))) {
        say('Nothing changed.')
        return false
    }
    await setupService().apply(steps)
    say(done)
    if (packageRoot().includes(`${sep}_npx${sep}`)) say('Code Shark is running from the npx cache. Install it with npm install -g so the hook keeps working.')
    return true
}

async function init(args: string[]): Promise<void> {
    ensureDataFolder(codeSharkEnvironment().dataDir)
    const service = setupService()
    const configSteps = await service.planConfig(await chooseRoots(args))
    const agents = await chooseAgents(args)
    const applied = await applyWithConsent([...configSteps, ...(await service.planInstall(agents))], args, 'Done. Start Code Shark with: codeshark start. New agent sessions here will swim live.')
    if (applied && agents.includes(AgentName.Codex)) say('Codex asks you to trust new hooks: run /hooks in Codex (or Settings > Hooks in its extension) and trust the Code Shark hook.')
    if (!applied || !configSteps.length) return
    resetEnvironment()
    await index()
}

async function uninstall(args: string[]): Promise<void> {
    await applyWithConsent(await setupService().planUninstall(), args, 'Done. Recorded dives are still in .codeshark/. Delete that folder to remove them.')
}

async function check([name]: string[]): Promise<void> {
    if (!name) throw new Error('Say which map to check: codeshark check <slug>')
    const { baseDir } = codeSharkEnvironment()
    const service = createTreasureMapsService()
    const exists = (path: string) => existsSync(join(baseDir, path))
    const reports = [checkMap(name, await service.getMap(name), exists), checkReview(name, await service.getReview(name), exists)]
    if (!reports.some((report) => report.found)) throw new Error(`There is no map or review called ${name} in .codeshark/`)
    reports.forEach((report) => report.lines.forEach(say))
    if (reports.some((report) => report.found && !report.valid)) process.exitCode = 1
}

async function version(): Promise<void> {
    say(packageVersion())
}

const COMMANDS: Record<string, (args: string[]) => Promise<void>> = { start, index, init, uninstall, check, hook: runHook, '--version': version, '-v': version }

export async function runCli(argv: string[]): Promise<void> {
    const [name, ...args] = argv
    const command = name ? COMMANDS[name] : undefined
    if (!command) {
        say(USAGE)
        process.exitCode = name && name !== 'help' && name !== '--help' ? 1 : 0
        return
    }
    try {
        await command(args)
    } catch (error) {
        process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
        process.exitCode = 1
    }
}
