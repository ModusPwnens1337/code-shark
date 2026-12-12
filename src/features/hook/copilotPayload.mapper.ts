import { findLines } from '@/src/features/hook/patchLines.mapper'
import { Json, JsonObject, ReadFile, isObject, text } from '@/src/features/hook/hook.types'

const BUILT_IN_TOOLS = ['Read', 'Write', 'Edit', 'Grep', 'Glob', 'Bash', 'Agent', 'WebFetch', 'WebSearch', 'AskUserQuestion', 'TodoWrite']

const EXIT_CODE = /\n?<shellId: \d+ completed with exit code (\d+)>\s*$/

const MAX_FILENAMES = 50

type ToolShape = { input: JsonObject; response?: Json; failed?: string }

function resultText(payload: JsonObject): string {
    const result = payload.tool_result
    return isObject(result) ? (text(result.text_result_for_llm) ?? '') : ''
}

function filenames(output: string): string[] {
    const names = output
        .split('\n')
        .map((line) => line.split(':')[0].trim())
        .filter(Boolean)
    return [...new Set(names)].slice(0, MAX_FILENAMES)
}

function readShape(input: JsonObject, output: string | null): ToolShape {
    const range = Array.isArray(input.view_range) ? input.view_range.filter((n): n is number => typeof n === 'number') : []
    const shaped: JsonObject = { file_path: input.path }
    if (range.length === 2 && range[1] >= range[0]) Object.assign(shaped, { offset: range[0], limit: range[1] - range[0] + 1 })
    if (output === null) return { input: shaped }
    const startLine = range[0] ?? 1
    const numLines = range.length === 2 && range[1] >= range[0] ? range[1] - range[0] + 1 : output.split('\n').length
    return { input: shaped, response: { file: { startLine, numLines } } }
}

function editShape(input: JsonObject, output: string | null, readFile: ReadFile): ToolShape {
    const shaped = { file_path: input.path }
    const path = text(input.path)
    const replacement = text(input.new_str)
    if (output === null || !path || replacement === null) return { input: shaped }
    const fileText = readFile(path)
    const span = fileText === null ? null : findLines(fileText, replacement.split('\n'))
    return { input: shaped, response: span ? { structuredPatch: [{ newStart: span.start, newLines: span.count }] } : output }
}

function searchShape(input: JsonObject, output: string | null): ToolShape {
    const paths = input.paths ?? input.path
    const shaped: JsonObject = { pattern: input.pattern ?? '' }
    if (typeof paths === 'string') shaped.path = paths
    return { input: shaped, response: output === null ? undefined : { filenames: filenames(output) } }
}

function bashShape(input: JsonObject, output: string | null): ToolShape {
    const shaped = { command: input.command ?? '', description: input.description ?? '' }
    if (output === null) return { input: shaped }
    const code = EXIT_CODE.exec(output)
    const stdout = output.replace(EXIT_CODE, '')
    if (code && code[1] !== '0') return { input: shaped, failed: `Exit code ${code[1]}\n${stdout}` }
    return { input: shaped, response: { stdout, stderr: '' } }
}

type Shaper = (input: JsonObject, output: string | null, readFile: ReadFile) => ToolShape

const SHAPERS: Record<string, Shaper> = {
    Read: (input, output) => readShape(input, output),
    Write: (input) => ({ input: { file_path: input.path } }),
    Edit: editShape,
    Grep: (input, output) => searchShape(input, output),
    Glob: (input, output) => searchShape(input, output),
    Bash: (input, output) => bashShape(input, output),
    Agent: (input, output) => ({ input: { description: input.description ?? input.name ?? '', subagent_type: input.agent_type ?? '' }, response: output ?? undefined }),
}

function toolShape(tool: string, input: JsonObject, output: string | null, readFile: ReadFile): ToolShape {
    const shaper = SHAPERS[tool]
    return shaper ? shaper(input, output, readFile) : { input, response: output ?? undefined }
}

export function copilotToolName(tool: string, mcpServers: string[]): string {
    if (BUILT_IN_TOOLS.includes(tool) || !tool.includes('-')) return tool
    const server = [...mcpServers].sort((a, b) => b.length - a.length).find((name) => tool.startsWith(`${name}-`))
    const split = server ?? tool.slice(0, tool.indexOf('-'))
    return `mcp__${split}__${tool.slice(split.length + 1)}`
}

function isSubagentNoise(payload: JsonObject): boolean {
    return Boolean(payload.parent_agent_id) && (payload.hook_event_name === 'Stop' || payload.hook_event_name === 'UserPromptSubmit')
}

function withParentSession(payload: JsonObject): JsonObject {
    const { timestamp, tool_result: result, parent_agent_id: parent, ...rest } = payload
    return parent && payload.hook_event_name !== 'SubagentStop' ? { ...rest, session_id: parent } : rest
}

export function fromCopilot(payload: JsonObject, readFile: ReadFile, mcpServers: string[]): JsonObject[] {
    if (isSubagentNoise(payload)) return []
    const record = withParentSession(payload)
    const tool = text(payload.tool_name)
    if (!tool) return [record]
    const isPost = payload.hook_event_name === 'PostToolUse'
    const shape = toolShape(tool, isObject(payload.tool_input) ? payload.tool_input : {}, isPost ? resultText(payload) : null, readFile)
    const shaped: JsonObject = { ...record, tool_name: copilotToolName(tool, mcpServers), tool_input: shape.input }
    if (shape.failed) return [{ ...shaped, hook_event_name: 'PostToolUseFailure', error: shape.failed }]
    if (shape.response !== undefined) shaped.tool_response = shape.response
    return [shaped]
}
