export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

export type JsonObject = { [key: string]: Json }

export enum AgentName {
    Claude = 'claude',
    Copilot = 'copilot',
    Codex = 'codex',
}

export type ReadFile = (path: string) => string | null

export type PatchFile = { kind: 'add' | 'update' | 'delete'; path: string; hunks: string[][] }

export type LineSpan = { start: number; count: number }

export function isObject(value: Json | undefined): value is JsonObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function text(value: Json | undefined): string | null {
    return typeof value === 'string' ? value : null
}
