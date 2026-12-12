import HIGHLIGHT_SCRIPT from '@/src/features/site/codeHighlight.browser.mjs'
import { loadBrowserModule } from '@/src/features/site/tests/browserModule.mock'

type HighlightModule = {
    languageFor(path: string): string | null
    splitHighlightedLines(html: string): string[]
    highlightLines(text: string, path: string, hljs?: unknown): string[]
}

const { languageFor, splitHighlightedLines, highlightLines } = loadBrowserModule<HighlightModule>(HIGHLIGHT_SCRIPT, [
    'languageFor',
    'splitHighlightedLines',
    'highlightLines',
])

describe('splitHighlightedLines', () => {
    test('keeps a multi-line comment colored on every line it spans', () => {
        const html = 'a<span class="hljs-comment">/* one\ntwo */</span>\nb'

        expect(splitHighlightedLines(html)).toEqual(['a<span class="hljs-comment">/* one</span>', '<span class="hljs-comment">two */</span>', 'b'])
    })

    test('reopens nested spans in order', () => {
        const html = '<span class="a"><span class="b">x\ny</span></span>'

        expect(splitHighlightedLines(html)).toEqual(['<span class="a"><span class="b">x</span></span>', '<span class="a"><span class="b">y</span></span>'])
    })
})

describe('highlightLines', () => {
    test('picks the grammar for each kind of file', () => {
        expect(['a.php', 'a.ts', 'a.js', 'a.mjs', 'a.vue', 'a.md'].map(languageFor)).toEqual(['php', 'typescript', 'javascript', 'javascript', 'xml', null])
        expect(['a.swift', 'a.m', 'a.kt', 'a.java', 'a.cs', 'a.py', 'a.go', 'a.rb', 'a.rs'].map(languageFor)).toEqual([
            'swift',
            'objectivec',
            'kotlin',
            'java',
            'csharp',
            'python',
            'go',
            'ruby',
            'rust',
        ])
    })

    test('escapes the code when there is no highlighter', () => {
        expect(highlightLines('if (a < b) {\n  c && d\n}', 'x.md', null)).toEqual(['if (a &lt; b) {', '  c &amp;&amp; d', '}'])
    })

    test('falls back to escaped code when the highlighter throws', () => {
        const broken = {
            highlight: () => {
                throw new Error('nope')
            },
        }

        expect(highlightLines('<b>', 'x.php', broken)).toEqual(['&lt;b&gt;'])
    })
})
