import {
    BashInputSchema,
    EditResponseSchema,
    FileInputSchema,
    FilenamesResponseSchema,
    HookPayload,
    ReadResponseSchema,
    SearchInputSchema,
} from '@/src/features/sessions/hookPayload.schema'
import { commandTargets } from '@/src/features/sessions/bashCommand.mapper'
import { mcpTarget, parseMcpTool } from '@/src/features/sessions/mcpTool.mapper'
import { isTestCommand, testResult } from '@/src/features/sessions/testResult.mapper'

const PLAYWRIGHT_TESTS = { service: 'Playwright', action: 'test run' }
import { toTarget } from '@/src/features/sessions/sharkTarget.mapper'
import { MAX_EVENT_TARGETS, PathContext, SharkTarget, ToolName } from '@/src/features/sessions/sessions.types'

const FILE_TOOLS: string[] = [ToolName.Read, ToolName.Edit, ToolName.MultiEdit, ToolName.Write]
const SEARCH_TOOLS: string[] = [ToolName.Grep, ToolName.Glob]

function lineRange(offset: number | undefined, limit: number | undefined): [number | null, number | null] {
    if (offset === undefined) return [limit === undefined ? null : 1, limit ?? null]
    return [offset, limit === undefined ? null : offset + limit - 1]
}

export function toolStartTargets(payload: HookPayload, context: PathContext): SharkTarget[] {
    const tool = payload.tool_name ?? ''
    if (FILE_TOOLS.includes(tool)) {
        const input = FileInputSchema.safeParse(payload.tool_input)
        if (!input.success) return []
        const [line, endLine] = tool === ToolName.Read ? lineRange(input.data.offset, input.data.limit) : [null, null]
        return [toTarget(input.data.file_path, context, line, endLine)]
    }
    if (SEARCH_TOOLS.includes(tool)) {
        const input = SearchInputSchema.safeParse(payload.tool_input)
        return input.success ? [toTarget(input.data.path ?? context.cwd, context)] : []
    }
    if (tool === ToolName.Bash) {
        const input = BashInputSchema.safeParse(payload.tool_input)
        if (!input.success) return []
        return isTestCommand(input.data.command) ? [mcpTarget(PLAYWRIGHT_TESTS)] : commandTargets(input.data.command, context)
    }
    const mcp = parseMcpTool(tool)
    return mcp ? [mcpTarget(mcp)] : []
}

function readEndTargets(payload: HookPayload, context: PathContext): SharkTarget[] {
    const input = FileInputSchema.safeParse(payload.tool_input)
    const response = ReadResponseSchema.safeParse(payload.tool_response)
    if (!input.success) return []
    if (!response.success) return toolStartTargets(payload, context)
    const { startLine, numLines } = response.data.file
    return [toTarget(input.data.file_path, context, startLine, startLine + Math.max(numLines, 1) - 1)]
}

function editEndTargets(payload: HookPayload, context: PathContext): SharkTarget[] {
    const input = FileInputSchema.safeParse(payload.tool_input)
    const response = EditResponseSchema.safeParse(payload.tool_response)
    if (!input.success) return []
    if (!response.success) return [toTarget(input.data.file_path, context)]
    const first = response.data.structuredPatch[0]
    const last = response.data.structuredPatch[response.data.structuredPatch.length - 1]
    return [toTarget(input.data.file_path, context, first.newStart, last.newStart + Math.max(last.newLines, 1) - 1)]
}

function searchEndTargets(payload: HookPayload, context: PathContext): SharkTarget[] {
    const response = FilenamesResponseSchema.safeParse(payload.tool_response)
    if (!response.success) return []
    return response.data.filenames.slice(0, MAX_EVENT_TARGETS).map((name) => toTarget(name, context))
}

export function toolEndTargets(payload: HookPayload, context: PathContext): SharkTarget[] {
    const tool = payload.tool_name ?? ''
    if (tool === ToolName.Read) return readEndTargets(payload, context)
    if (tool === ToolName.Edit || tool === ToolName.MultiEdit) return editEndTargets(payload, context)
    if (tool === ToolName.Write) return toolStartTargets(payload, context)
    if (tool === ToolName.Bash && testResult(payload)) return [mcpTarget(PLAYWRIGHT_TESTS)]
    if (SEARCH_TOOLS.includes(tool)) return searchEndTargets(payload, context)
    return []
}
