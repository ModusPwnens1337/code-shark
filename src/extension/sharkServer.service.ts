import { ChildProcess, spawn } from 'node:child_process'
import { portFromOutput } from '@/src/extension/extension.mapper'

const START_TIMEOUT_MS = 60_000

export class SharkServer {
    private child: ChildProcess | null = null

    private port: number | null = null

    constructor(
        private readonly cliPath: string,
        private readonly log: (line: string) => void,
    ) {}

    get runningPort(): number | null {
        return this.child && this.child.exitCode === null ? this.port : null
    }

    start(projectDir: string, wantedPort: number, allowedHosts: string[]): Promise<number> {
        if (this.runningPort) return Promise.resolve(this.runningPort)
        return new Promise((done, fail) => {
            let output = ''
            const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1', INIT_CWD: projectDir, CODE_SHARK_ALLOWED_HOSTS: allowedHosts.join(',') }
            const child = spawn(process.execPath, [this.cliPath, 'start', '--port', String(wantedPort)], { cwd: projectDir, env })
            this.child = child
            const timer = setTimeout(() => fail(new Error('Code Shark did not start within a minute. See the Code Shark output.')), START_TIMEOUT_MS)
            const onData = (chunk: Buffer) => {
                const text = chunk.toString()
                this.log(text.trimEnd())
                output += text
                const port = portFromOutput(output)
                if (port && !this.port) {
                    this.port = port
                    clearTimeout(timer)
                    done(port)
                }
            }
            child.stdout?.on('data', onData)
            child.stderr?.on('data', onData)
            child.on('exit', (code) => {
                clearTimeout(timer)
                this.log(`Code Shark stopped (exit ${code ?? 'signal'})`)
                this.child = null
                this.port = null
                fail(new Error('Code Shark stopped before it was ready. See the Code Shark output.'))
            })
        })
    }

    stop(): void {
        this.child?.kill()
        this.child = null
        this.port = null
    }
}
