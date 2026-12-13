import { createServer } from 'node:net'

const PORT_ATTEMPTS = 20

function isFree(port: number): Promise<boolean> {
    return new Promise((done) => {
        const probe = createServer()
        probe.once('error', () => done(false))
        probe.listen(port, '127.0.0.1', () => probe.close(() => done(true)))
    })
}

export async function freePort(preferred: number): Promise<number> {
    for (let port = preferred; port < preferred + PORT_ATTEMPTS; port += 1) {
        if (await isFree(port)) return port
    }
    return preferred
}
