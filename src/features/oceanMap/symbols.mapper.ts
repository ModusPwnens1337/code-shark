import { LANGUAGES, Language, SymbolPattern, VUE_EXTENSION, languageFor } from '@/src/features/oceanMap/languages.types'
import { ExtractedSource, MAX_SYMBOL_LINE_LENGTH, OceanSymbol, SymbolKind } from '@/src/features/oceanMap/oceanMap.types'

const KEYWORDS = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'with', 'else', 'do', 'try', 'super', 'constructor', 'new', 'throw', 'synchronized', 'using', 'lock', 'foreach'])

type VueSection = 'template' | 'scriptStart' | 'scriptEnd' | 'style' | null

function vueSection(line: string): VueSection {
    if (/^<template[\s>]/.test(line)) return 'template'
    if (/^<script[\s>]/.test(line)) return 'scriptStart'
    if (/^<\/script>/.test(line)) return 'scriptEnd'
    if (/^<style[\s>]/.test(line)) return 'style'
    return null
}

function matchSymbol(line: string, patterns: SymbolPattern[], lineNumber: number): OceanSymbol | null {
    if (line.length > MAX_SYMBOL_LINE_LENGTH) return null
    for (const [kind, pattern] of patterns) {
        const match = pattern.exec(line)
        if (match && !KEYWORDS.has(match[1])) return [match[1], kind, lineNumber]
    }
    return null
}

class VueScanner {
    readonly symbols: OceanSymbol[] = []

    private inScript = false

    private inStyle = false

    private style: OceanSymbol | null = null

    scan(line: string, lineNumber: number): void {
        const section = vueSection(line)
        if (section && section !== 'style') this.inStyle = false
        if (section === 'style' || (this.inStyle && line.includes('</style>'))) this.noteStyle(line, lineNumber)
        else if (section === 'template') this.symbols.push(['template', SymbolKind.Template, lineNumber])
        else if (section === 'scriptStart' || section === 'scriptEnd') this.inScript = section === 'scriptStart'
        else if (this.inScript) this.noteScript(line, lineNumber)
    }

    private noteStyle(line: string, lineNumber: number): void {
        if (!this.style) {
            this.style = ['style', SymbolKind.Style, lineNumber]
            this.symbols.push(this.style)
        }
        if (line.includes('</style>')) this.style[3] = lineNumber
        this.inStyle = true
    }

    private noteScript(line: string, lineNumber: number): void {
        const symbol = matchSymbol(line, LANGUAGES.script.patterns, lineNumber)
        if (symbol) this.symbols.push(symbol)
    }
}

function extractVueSymbols(lines: string[]): OceanSymbol[] {
    const scanner = new VueScanner()
    lines.forEach((line, index) => scanner.scan(line, index + 1))
    return scanner.symbols
}

function lineSymbol(line: string, lineNumber: number, language: Language): OceanSymbol | null {
    const symbol = matchSymbol(line, language.patterns, lineNumber)
    if (symbol && language.indentedFunctionIsMethod && symbol[1] === SymbolKind.Function && /^\s/.test(line)) return [symbol[0], SymbolKind.Method, symbol[2]]
    return symbol
}

function extractLineSymbols(lines: string[], language: Language): OceanSymbol[] {
    return lines.map((line, index) => lineSymbol(line, index + 1, language)).filter((symbol): symbol is OceanSymbol => symbol !== null)
}

export function extractSymbols(source: string, extension: string): ExtractedSource {
    const lines = source.split('\n')
    if (extension === VUE_EXTENSION) return { lines: lines.length, symbols: extractVueSymbols(lines) }
    const language = languageFor(extension)
    return { lines: lines.length, symbols: language ? extractLineSymbols(lines, language) : [] }
}
