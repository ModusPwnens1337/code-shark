import { JsonObject } from '@/src/features/hook/hook.types'

export type ShellTool = { tool: 'Read' | 'Grep' | 'Glob'; input: JsonObject }

const SHELL_JOINS = /[|;&<>`$(]/

function words(command: string): string[] | null {
    if (SHELL_JOINS.test(command.replace(/'[^']*'/g, "''").replace(/"[^"]*"/g, '""'))) return null
    return [...command.matchAll(/'([^']*)'|"([^"]*)"|(\S+)/g)].map((match) => match[1] ?? match[2] ?? match[3])
}

function sedRange(script: string): [number, number] | null {
    const match = /^(\d+),(\d+)p$/.exec(script)
    return match ? [Number(match[1]), Number(match[2])] : null
}

function catRead(args: string[]): ShellTool | null {
    return args.length === 1 && !args[0].startsWith('-') ? { tool: 'Read', input: { file_path: args[0] } } : null
}

function sedRead(args: string[]): ShellTool | null {
    const range = args.length === 3 && args[0] === '-n' ? sedRange(args[1]) : null
    return range ? { tool: 'Read', input: { file_path: args[2], offset: range[0], limit: range[1] - range[0] + 1 } } : null
}

function headRead(args: string[]): ShellTool | null {
    if (args.length !== 3 || args[0] !== '-n' || !/^\d+$/.test(args[1])) return null
    return { tool: 'Read', input: { file_path: args[2], offset: 1, limit: Number(args[1]) } }
}

const READERS: Record<string, (args: string[]) => ShellTool | null> = { cat: catRead, sed: sedRead, head: headRead }

function readCommand([name, ...args]: string[]): ShellTool | null {
    return Object.hasOwn(READERS, name) ? READERS[name](args) : null
}

function searchCommand(parts: string[]): ShellTool | null {
    const [name, ...args] = parts
    if (name !== 'rg') return null
    const globAt = args.indexOf('-g')
    const plain = args.filter((arg, i) => !arg.startsWith('-') && args[i - 1] !== '-g')
    if (args.includes('--files')) return { tool: 'Glob', input: { pattern: globAt >= 0 ? (args[globAt + 1] ?? '*') : '*', ...(plain[0] ? { path: plain[0] } : {}) } }
    if (!plain.length) return null
    return { tool: 'Grep', input: { pattern: plain[0], ...(plain[1] ? { path: plain[1] } : {}) } }
}

export function shellTool(command: string): ShellTool | null {
    const parts = words(command.trim())
    if (!parts || !parts.length) return null
    return readCommand(parts) ?? searchCommand(parts)
}

export function outputFilenames(output: string, limit: number): string[] {
    const names = output
        .split('\n')
        .map((line) => line.split(':')[0].trim())
        .filter(Boolean)
    return [...new Set(names)].slice(0, limit)
}
