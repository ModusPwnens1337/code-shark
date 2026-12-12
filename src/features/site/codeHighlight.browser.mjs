const LANGUAGES = {
    php: 'php',
    ts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    mjs: 'javascript',
    cjs: 'javascript',
    jsx: 'javascript',
    vue: 'xml',
    swift: 'swift',
    m: 'objectivec',
    mm: 'objectivec',
    h: 'objectivec',
    kt: 'kotlin',
    kts: 'kotlin',
    java: 'java',
    cs: 'csharp',
    py: 'python',
    go: 'go',
    rb: 'ruby',
    rs: 'rust',
}
const TOKENS = /<span[^>]*>|<\/span>|\n|[^<\n]+|</g

export function languageFor(path) {
    return LANGUAGES[path.split('.').pop()] ?? null
}

export function escapeHtml(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function splitHighlightedLines(html) {
    const lines = []
    const open = []
    let current = ''
    for (const [token] of html.matchAll(TOKENS)) {
        if (token === '\n') {
            lines.push(current + '</span>'.repeat(open.length))
            current = open.join('')
        } else {
            if (token.startsWith('<span')) open.push(token)
            else if (token === '</span>') open.pop()
            current += token
        }
    }
    lines.push(current + '</span>'.repeat(open.length))
    return lines
}

export function highlightLines(text, path, hljs = globalThis.hljs) {
    const language = languageFor(path)
    if (!hljs || !language) return text.split('\n').map(escapeHtml)
    try {
        return splitHighlightedLines(hljs.highlight(text, { language, ignoreIllegals: true }).value)
    } catch {
        return text.split('\n').map(escapeHtml)
    }
}
