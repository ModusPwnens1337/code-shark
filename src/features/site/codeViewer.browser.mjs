import { highlightLines } from './codeHighlight.browser.mjs'

const MAX_MARKED_LINES = 400
const KIND_LABEL = { c: 'class', f: 'function', m: 'method', t: 'template', s: 'style' }
const TONES = ['hl', 'hl-read', 'hl-edit', 'hl-look']
const EDITOR_ORIGIN = /^vscode-webview:\/\//

function editorOrigin() {
    if (window.parent === window) return null
    const parent = window.location.ancestorOrigins?.[0] ?? ''
    return EDITOR_ORIGIN.test(parent) ? parent : null
}

export class CodeViewer {
    constructor({ onOpen, isOpen, onSymbol }) {
        this.onOpen = onOpen
        this.isOpen = isOpen
        this.onSymbol = onSymbol
        this.cache = new Map()
        this.renderedPath = null
        this.marked = []
        this.loadId = 0
        this.following = true
        this.path = document.getElementById('code-path')
        this.meta = document.getElementById('code-meta')
        this.symbols = document.getElementById('code-symbols')
        this.lines = document.getElementById('code-lines')
        this.followButton = document.getElementById('code-follow')
        this.followButton.addEventListener('click', () => this.setFollowing(!this.following))
        this.range = null
        this.editorButton = document.getElementById('code-editor')
        this.editorOrigin = editorOrigin()
        this.editorButton.hidden = !this.editorOrigin
        this.editorButton.addEventListener('click', () => this.openInEditor())
    }

    openInEditor() {
        if (!this.renderedPath || !this.editorOrigin) return
        window.parent.postMessage({ type: 'codeshark:open', path: this.renderedPath, line: this.range?.line ?? null, endLine: this.range?.endLine ?? null }, this.editorOrigin)
    }

    setFollowing(on) {
        this.following = on
        this.followButton.setAttribute('aria-pressed', String(on))
    }

    invalidate(path) {
        this.cache.delete(path)
        if (this.renderedPath === path) this.renderedPath = null
    }

    async source(path) {
        if (!this.cache.has(path)) {
            const response = await fetch(`/api/source?path=${encodeURIComponent(path)}`)
            const body = await response.json()
            if (!response.ok) throw new Error(body.error ?? 'The file could not be read')
            this.cache.set(path, body)
        }
        return this.cache.get(path)
    }

    open(fileNode, range = null) {
        this.onOpen()
        return this.show(fileNode, range, 'look')
    }

    follow(fileNode, target, tone) {
        if (!this.following || !this.isOpen()) return
        const range = target.line === null ? null : { line: target.line, endLine: target.endLine ?? target.line }
        this.show(fileNode, range, tone)
    }

    async show(fileNode, range, tone) {
        const loadId = ++this.loadId
        let source
        try {
            source = await this.source(fileNode.path)
        } catch (error) {
            if (loadId === this.loadId) this.showError(fileNode.path, error.message)
            return
        }
        if (loadId !== this.loadId) return
        if (this.renderedPath !== fileNode.path) this.render(fileNode, source)
        this.mark(range, tone)
    }

    showHint() {
        this.loadId++
        this.showError('No file chosen', 'Double-click a file or coral in the ocean to choose one.')
    }

    showError(path, message) {
        this.renderedPath = null
        this.path.textContent = path
        this.meta.textContent = message
        this.symbols.replaceChildren()
        this.lines.replaceChildren()
    }

    render(fileNode, source) {
        this.renderedPath = fileNode.path
        this.path.textContent = fileNode.path
        this.meta.textContent = `${source.lines.toLocaleString()} lines`
        this.renderSymbols(fileNode)
        const html = highlightLines(source.text, source.path)
        this.lines.innerHTML = html.map((line, i) => `<div class="ln"><span class="no">${i + 1}</span><code>${line || ' '}</code></div>`).join('')
        this.lines.scrollTop = 0
        this.marked = []
    }

    renderSymbols(fileNode) {
        const corals = (fileNode.children ?? []).filter((child) => child.kind === 'sym')
        this.symbols.replaceChildren(
            ...corals.map((coral) => {
                const chip = document.createElement('button')
                chip.type = 'button'
                chip.className = `chip kind-${coral.data.k}`
                chip.textContent = coral.data.n
                chip.title = `${KIND_LABEL[coral.data.k]} · lines ${coral.data.line}–${coral.data.end}`
                chip.addEventListener('click', () => {
                    this.mark({ line: coral.data.line, endLine: coral.data.end }, 'look')
                    this.onSymbol(coral)
                })
                return chip
            }),
        )
        this.symbols.hidden = corals.length === 0
    }

    mark(range, tone) {
        for (const line of this.marked) line.classList.remove(...TONES)
        this.marked = []
        this.range = range
        if (!range) return
        const last = Math.min(range.endLine ?? range.line, range.line + MAX_MARKED_LINES, this.lines.children.length)
        for (let n = range.line; n <= last; n++) {
            const line = this.lines.children[n - 1]
            line.classList.add('hl', `hl-${tone}`)
            this.marked.push(line)
        }
        const first = this.lines.children[range.line - 1]
        if (first) this.lines.scrollTo({ top: Math.max(0, first.offsetTop - this.lines.clientHeight * 0.25), behavior: 'smooth' })
    }
}
