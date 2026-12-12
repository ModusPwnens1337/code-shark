import { isAbsolute, normalize, sep } from 'node:path'

export type OpenRequest = { path: string; line: number | null; endLine: number | null }

const SWIMMING = /swimming at http:\/\/localhost:(\d+)/

const OPEN_MESSAGE = 'codeshark:open'

export function portFromOutput(output: string): number | null {
    const match = SWIMMING.exec(output)
    return match ? Number(match[1]) : null
}

function lineNumber(value: unknown): number | null {
    return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null
}

function projectPath(path: unknown): string | null {
    if (typeof path !== 'string' || !path || isAbsolute(path)) return null
    const clean = normalize(path)
    return clean.split(sep).includes('..') ? null : clean
}

export function toOpenRequest(message: unknown): OpenRequest | null {
    if (typeof message !== 'object' || message === null) return null
    const { type, path, line, endLine } = message as Record<string, unknown>
    const clean = type === OPEN_MESSAGE ? projectPath(path) : null
    if (!clean) return null
    const start = lineNumber(line)
    const end = lineNumber(endLine)
    return { path: clean, line: start, endLine: start && end && end >= start ? end : start }
}

export function panelHtml(sharkUrl: string, nonce: string): string {
    const origin = new URL(sharkUrl).origin
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src ${origin}; script-src 'nonce-${nonce}'; style-src 'unsafe-inline';">
<style>html, body, iframe { margin: 0; padding: 0; width: 100%; height: 100%; border: 0; overflow: hidden; background: #04121f; }</style>
</head>
<body>
<iframe id="shark" src="${sharkUrl}" title="Code Shark"></iframe>
<script nonce="${nonce}">
const vscode = acquireVsCodeApi()
const frame = document.getElementById('shark')
window.addEventListener('message', (event) => {
    if (event.source === frame.contentWindow && event.data && event.data.type === '${OPEN_MESSAGE}') vscode.postMessage(event.data)
})
</script>
</body>
</html>`
}
