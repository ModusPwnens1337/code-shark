import { AgentInputSchema, BashInputSchema, HookPayload, SearchInputSchema, WebInputSchema } from '@/src/features/sessions/hookPayload.schema'
import { McpTool, mcpDetail, parseMcpTool } from '@/src/features/sessions/mcpTool.mapper'
import { testResult } from '@/src/features/sessions/testResult.mapper'
import { HookEventName, MAX_CAPTION_DETAIL, SharkTarget, ToolName } from '@/src/features/sessions/sessions.types'

export function truncate(text: string, max = MAX_CAPTION_DETAIL): string {
    const flat = text.replace(/\s+/g, ' ').trim()
    return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

export function shortPath(target: SharkTarget | undefined): string {
    if (!target) return 'the ocean'
    if (target.path === '') return 'the whole ocean'
    return target.path.split('/').slice(-2).join('/')
}

function lineDetail(target: SharkTarget | undefined): string {
    if (!target || target.line === null) return ''
    return target.endLine === null || target.endLine === target.line ? `, line ${target.line}` : `, lines ${target.line}–${target.endLine}`
}

function mcpCaption(payload: HookPayload, tool: McpTool): string {
    const detail = truncate(mcpDetail(payload.tool_input), 60)
    return `${tool.service}: ${tool.action}${detail ? ` ${detail}` : ''}`
}

function searchCaption(payload: HookPayload, target: SharkTarget | undefined): string {
    const input = SearchInputSchema.safeParse(payload.tool_input)
    const pattern = input.success ? truncate(input.data.pattern, 50) : ''
    if (payload.tool_name === ToolName.Glob) return `Looking for ${pattern} in ${shortPath(target)}`
    return `Searching ${shortPath(target)} for "${pattern}"`
}

function otherToolCaption(payload: HookPayload, tool: string): string {
    if (tool === ToolName.Bash) {
        const input = BashInputSchema.safeParse(payload.tool_input)
        return input.success ? `Running: ${truncate(input.data.description ?? input.data.command)}` : 'Running a command'
    }
    if (tool === ToolName.Agent || tool === ToolName.Task) {
        const input = AgentInputSchema.safeParse(payload.tool_input)
        return `Sending a baby shark: ${truncate((input.success && input.data.description) || 'a subagent task')}`
    }
    if (tool === ToolName.WebFetch || tool === ToolName.WebSearch) {
        const input = WebInputSchema.safeParse(payload.tool_input)
        return `Surfacing for the web: ${truncate((input.success && (input.data.query ?? input.data.url)) || 'a page')}`
    }
    const mcp = parseMcpTool(tool)
    if (mcp) return mcpCaption(payload, mcp)
    return `Using ${tool}`
}

export function toolStartCaption(payload: HookPayload, targets: SharkTarget[]): string {
    const tool = payload.tool_name ?? 'a tool'
    const target = targets[0]
    if (tool === ToolName.Read) return `Reading ${shortPath(target)}${lineDetail(target)}`
    if (tool === ToolName.Edit || tool === ToolName.MultiEdit) return `Editing ${shortPath(target)}`
    if (tool === ToolName.Write) return `Writing ${shortPath(target)}`
    if (tool === ToolName.Grep || tool === ToolName.Glob) return searchCaption(payload, target)
    return otherToolCaption(payload, tool)
}

export function toolEndCaption(payload: HookPayload, targets: SharkTarget[]): string {
    const tool = payload.tool_name ?? ''
    if (tool === ToolName.Grep || tool === ToolName.Glob) {
        const count = targets.length
        return count === 0 ? 'Nothing found' : `Found ${count} ${count === 1 ? 'file' : 'files'}`
    }
    if (tool === ToolName.Edit || tool === ToolName.MultiEdit) return `Edited ${shortPath(targets[0])}${lineDetail(targets[0])}`
    const tests = testResult(payload)
    if (tests) return tests.failed ? `Tests: ${tests.failed} failed, ${tests.passed} passed` : `Tests: all ${tests.passed} passed`
    if (payload.hook_event_name === HookEventName.PostToolUseFailure) return `${tool || 'A tool'} failed`
    const mcp = parseMcpTool(tool)
    if (mcp) return `${mcp.service}: ${mcp.action} done`
    return `Finished ${tool || 'a tool'}`
}

const IDE_CONTEXT = /<(ide_[a-z_]+|system-reminder)>[\s\S]*?<\/\1>/g

export function promptCaption(prompt: string | undefined): string {
    const text = prompt?.replace(IDE_CONTEXT, '').trim()
    return text ? `New task: ${truncate(text)}` : 'New task'
}
