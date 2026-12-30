const { execFileSync, execSync, spawn } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const CLI = path.join(ROOT, 'dist', 'cli.js')
const WINDOWS = process.platform === 'win32'
const PORT = 7899

const temp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'codeshark-smoke-')))
const home = path.join(temp, 'home')
const project = path.join(temp, 'pet shop')
const env = {
    ...process.env,
    HOME: home,
    USERPROFILE: home,
    CODEX_HOME: path.join(home, '.codex'),
    COPILOT_HOME: path.join(home, '.copilot'),
    CLAUDE_CONFIG_DIR: path.join(home, '.claude'),
    INIT_CWD: project,
}

function write(file, text) {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, text)
}

function readJson(file) {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
}

function runHook(shell, command, payload) {
    const input = JSON.stringify(payload)
    if (shell === 'cmd') return execFileSync('cmd.exe', ['/D', '/S', '/C', `"${command}"`], { input, env, cwd: project, windowsVerbatimArguments: true })
    if (shell === 'powershell') return execFileSync('powershell', ['-NoProfile', '-Command', command], { input, env, cwd: project })
    return execSync(command, { input, env, cwd: project, shell: shell === 'bash' ? 'bash' : '/bin/sh' })
}

async function serve() {
    const child = spawn(process.execPath, [CLI, 'start', '--port', String(PORT)], { cwd: project, env })
    await new Promise((done, fail) => {
        let output = ''
        child.stdout.on('data', (chunk) => {
            output += chunk
            if (output.includes('swimming at')) done()
        })
        child.on('exit', () => fail(new Error(`server stopped: ${output}`)))
    })
    return child
}

async function events(sessionId) {
    const response = await fetch(`http://localhost:${PORT}/api/sessions/${sessionId}`)
    return response.ok ? response.json() : []
}

function check(name, actual, expected) {
    const ok = JSON.stringify(actual) === JSON.stringify(expected)
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${JSON.stringify(actual)}`)
    if (!ok) process.exitCode = 1
}

;(async () => {
    write(path.join(project, 'src', 'app.ts'), 'export function main() {\n}\n')
    write(path.join(project, 'src', 'pets', 'pet.ts'), 'export class Pet {\n}\n')
    execFileSync(process.execPath, [CLI, 'init', '--yes', '--agent', 'claude,copilot,codex'], { cwd: project, env, stdio: 'inherit' })

    check('version', execFileSync(process.execPath, [CLI, '--version'], { cwd: project, env, encoding: 'utf8' }).trim(), readJson(path.join(ROOT, 'package.json')).version)

    const claude = readJson(path.join(project, '.claude', 'settings.local.json')).hooks.PreToolUse[0].hooks[0].command
    runHook(WINDOWS ? 'cmd' : 'sh', claude, { session_id: 'smoke-claude', hook_event_name: 'PreToolUse', cwd: project, tool_name: 'Read', tool_input: { file_path: path.join(project, 'src', 'app.ts') } })

    runHook(WINDOWS ? 'cmd' : 'sh', claude, {
        session_id: 'smoke-claude-config',
        transcript_path: path.join(temp, 'my-claude', 'projects', 'pet-shop', 'smoke-claude-config.jsonl'),
        hook_event_name: 'PreToolUse',
        cwd: project,
        model: 'test',
        tool_name: 'Read',
        tool_input: { file_path: path.join(project, 'src', 'app.ts') },
    })

    const copilot = readJson(path.join(home, '.copilot', 'hooks', 'codeshark.json')).hooks.PreToolUse[0]
    runHook(WINDOWS ? 'powershell' : 'bash', WINDOWS ? copilot.powershell : copilot.bash, {
        hook_event_name: 'PreToolUse',
        session_id: 'smoke-copilot',
        timestamp: new Date().toISOString(),
        cwd: project,
        tool_name: 'Read',
        tool_input: { path: path.join(project, 'src', 'pets', 'pet.ts') },
    })

    const codex = readJson(path.join(home, '.codex', 'hooks.json')).hooks.PreToolUse[0].hooks[0]
    runHook(WINDOWS ? 'cmd' : 'sh', WINDOWS ? codex.commandWindows : codex.command, {
        session_id: 'smoke-codex',
        hook_event_name: 'PreToolUse',
        cwd: project,
        model: 'test',
        turn_id: 't1',
        tool_name: 'Bash',
        tool_use_id: 'c1',
        tool_input: { command: 'cat src/pets/pet.ts' },
    })

    const server = await serve()
    try {
        const index = await (await fetch(`http://localhost:${PORT}/api/index`)).json()
        check('mapped files', index.files, 2)
        check('Claude target', (await events('smoke-claude')).flatMap((event) => event.targets.map((target) => target.path)), ['src/app.ts'])
        check('Claude target, custom config folder', (await events('smoke-claude-config')).flatMap((event) => event.targets.map((target) => target.path)), ['src/app.ts'])
        check('Copilot target', (await events('smoke-copilot')).flatMap((event) => event.targets.map((target) => target.path)), ['src/pets/pet.ts'])
        check('Codex target', (await events('smoke-codex')).flatMap((event) => event.targets.map((target) => target.path)), ['src/pets/pet.ts'])
        check('source route', (await fetch(`http://localhost:${PORT}/api/source?path=src/app.ts`)).status, 200)
    } finally {
        server.kill()
        fs.rmSync(temp, { recursive: true, force: true })
    }
})().catch((error) => {
    console.error(error)
    process.exitCode = 1
})
