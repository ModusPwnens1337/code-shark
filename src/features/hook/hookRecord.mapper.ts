import { Json, JsonObject, isObject } from '@/src/features/hook/hook.types'

export const MAX_STRING_LENGTH = 2000

const OUTPUT_TAIL_LENGTH = 1990

const COMMAND_TAIL_LENGTH = 1000

const COMMAND_CUT = '…[truncated]…'

const SESSION_ID = /^[\w-]+$/

function without(value: JsonObject, ...keys: string[]): JsonObject {
    return Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key)))
}

function tail(value: Json): Json {
    return typeof value === 'string' && value.length > MAX_STRING_LENGTH ? `…${value.slice(-OUTPUT_TAIL_LENGTH)}` : value
}

function capStrings(value: Json): Json {
    if (typeof value === 'string') return value.length > MAX_STRING_LENGTH ? `${value.slice(0, MAX_STRING_LENGTH)}…[truncated]` : value
    if (Array.isArray(value)) return value.map(capStrings)
    if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, capStrings(child)]))
    return value
}

function shortenCommand(value: Json): Json {
    if (typeof value !== 'string' || value.length <= MAX_STRING_LENGTH) return value
    return `${value.slice(0, MAX_STRING_LENGTH - COMMAND_TAIL_LENGTH - COMMAND_CUT.length)}${COMMAND_CUT}${value.slice(-COMMAND_TAIL_LENGTH)}`
}

function trimInput(input: JsonObject): JsonObject {
    const kept = without(input, 'content')
    if ('command' in kept) kept.command = shortenCommand(kept.command)
    return kept
}

function trimResponse(response: Json): Json {
    if (!isObject(response)) return response
    const kept = without(response, 'originalFile')
    if (isObject(kept.file)) kept.file = without(kept.file, 'content')
    if ('stdout' in kept) kept.stdout = tail(kept.stdout)
    if ('stderr' in kept) kept.stderr = tail(kept.stderr)
    return kept
}

export function toHookRecord(payload: JsonObject, ts: number): JsonObject {
    const record = without(payload, 'last_assistant_message')
    if (isObject(record.tool_input)) record.tool_input = trimInput(record.tool_input)
    if ('tool_response' in record) record.tool_response = trimResponse(record.tool_response)
    if ('error' in record) record.error = tail(record.error)
    return { ...(capStrings(record) as JsonObject), ts }
}

export function parseHookPayload(text: string): JsonObject | null {
    try {
        const value = JSON.parse(text) as Json
        return isObject(value) ? value : null
    } catch {
        return null
    }
}

export function sessionFileName(payload: JsonObject): string {
    const id = payload.session_id
    return `${typeof id === 'string' && SESSION_ID.test(id) ? id : 'unknown'}.jsonl`
}
