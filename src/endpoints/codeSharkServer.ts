import { IncomingMessage, Server, ServerResponse, createServer } from 'node:http'
import { handler } from '@/src/endpoints/codeSharkHandler'
import { streamHandler } from '@/src/endpoints/codeSharkStreamHandler'
import { STREAM_PATH } from '@/src/features/sessions/sessions.types'
import { SAFE_HEADERS, allowedHostsFrom, isAllowedHost } from '@/src/endpoints/requestGuard.mapper'

const PORT_ATTEMPTS = 20

const EXTRA_HOSTS = allowedHostsFrom(process.env.CODE_SHARK_ALLOWED_HOSTS)

async function serve(req: IncomingMessage, res: ServerResponse): Promise<void> {
    Object.entries(SAFE_HEADERS).forEach(([name, value]) => res.setHeader(name, value))
    if (!isAllowedHost(req.headers.host, EXTRA_HOSTS)) {
        process.stderr.write(`Refused a request for host ${req.headers.host ?? '(none)'}. Add it to CODE_SHARK_ALLOWED_HOSTS if you meant to open Code Shark there.\n`)
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('Code Shark only answers requests for localhost.')
        return
    }
    const url = new URL(req.url ?? '/', 'http://localhost')
    try {
        if (url.pathname === STREAM_PATH) {
            await streamHandler(req, res)
            return
        }
        const response = await handler({ method: req.method ?? 'GET', path: url.pathname, query: Object.fromEntries(url.searchParams) })
        res.writeHead(response.statusCode, response.headers)
        res.end(response.body)
    } catch (error) {
        process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`)
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('Something went wrong in the ocean. See the server log.')
    }
}

function listen(server: Server, port: number): Promise<boolean> {
    return new Promise((done, fail) => {
        const onError = (error: NodeJS.ErrnoException) => {
            server.removeAllListeners('listening')
            if (error.code === 'EADDRINUSE') done(false)
            else fail(error)
        }
        server.once('error', onError)
        server.once('listening', () => {
            server.off('error', onError)
            done(true)
        })
        server.listen(port, '127.0.0.1')
    })
}

export async function startServer(preferredPort: number): Promise<number> {
    const server = createServer((req, res) => {
        serve(req, res)
    })
    for (let port = preferredPort; port < preferredPort + PORT_ATTEMPTS; port += 1) {
        if (await listen(server, port)) return port
    }
    throw new Error(`Ports ${preferredPort} to ${preferredPort + PORT_ATTEMPTS - 1} are all in use. Pick another with --port.`)
}
