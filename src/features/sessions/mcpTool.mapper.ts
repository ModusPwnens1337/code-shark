import { z } from 'zod'
import { MCP_TARGET_PREFIX, MCP_TOOL_PREFIX, SharkTarget } from '@/src/features/sessions/sessions.types'

export type McpTool = {
    service: string
    action: string
}

const DETAIL_KEYS = ['name', 'query', 'task_id', 'url', 'element', 'model_operators'] as const

const McpInputSchema = z.record(z.string(), z.unknown())

function titleCase(text: string): string {
    return text.replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
}

export function parseMcpTool(tool: string): McpTool | null {
    if (!tool.startsWith(MCP_TOOL_PREFIX)) return null
    const [, server = '', ...actionParts] = tool.split('__')
    const service = titleCase(server.replace(/^claude_ai_/, '').replace(/^plugin_[^_]+_/, '').replace(/_/g, ' '))
    const prefix = `${service.toLowerCase().replace(/ /g, '_')}_`
    const raw = actionParts.join('__')
    const action = (raw.toLowerCase().startsWith(prefix) ? raw.slice(prefix.length) : raw).replace(/_/g, ' ')
    return { service, action }
}

export function mcpDetail(input: unknown): string {
    const parsed = McpInputSchema.safeParse(input)
    if (!parsed.success) return ''
    const key = DETAIL_KEYS.find((name) => parsed.data[name] !== undefined)
    if (!key) return ''
    const value = parsed.data[key]
    return Array.isArray(value) ? value.join(', ') : String(value)
}

export function mcpTarget(tool: McpTool): SharkTarget {
    return { path: `${MCP_TARGET_PREFIX}${tool.service}/${tool.action}`, outside: true, line: null, endLine: null }
}
