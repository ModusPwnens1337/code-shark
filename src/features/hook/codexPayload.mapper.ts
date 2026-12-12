import { isAbsolute, resolve } from 'node:path'
import { findLines, parsePatch } from '@/src/features/hook/patchLines.mapper'
import { outputFilenames, shellTool } from '@/src/features/hook/shellRead.mapper'
import { Json, JsonObject, LineSpan, PatchFile, ReadFile, isObject, text } from '@/src/features/hook/hook.types'

const MAX_FILENAMES = 50

const SANDBOX_FAILURE = /^bwrap:|^sandbox-exec:/

function outputText(response: Json | undefined): string {
    if (typeof response === 'string') return response
    return response === undefined ? '' : JSON.stringify(response)
}

function shellRecord(record: JsonObject, command: string, output: string | null): JsonObject {
    const shell = shellTool(command)
    if (!shell) return { ...record, tool_name: 'Bash', tool_input: { command }, ...(output === null ? {} : { tool_response: { stdout: output, stderr: '' } }) }
    const shaped: JsonObject = { ...record, tool_name: shell.tool, tool_input: shell.input }
    if (output === null) return shaped
    if (shell.tool === 'Read') {
        const offset = typeof shell.input.offset === 'number' ? shell.input.offset : 1
        shaped.tool_response = { file: { startLine: offset, numLines: output.replace(/\n$/, '').split('\n').length } }
    } else shaped.tool_response = { filenames: outputFilenames(output, MAX_FILENAMES) }
    return shaped
}

function patchResponse(file: PatchFile, cwd: string, readFile: ReadFile): Json | undefined {
    if (file.kind !== 'update') return undefined
    const fileText = readFile(isAbsolute(file.path) ? file.path : resolve(cwd, file.path))
    if (fileText === null) return undefined
    const spans = file.hunks.map((hunk) => findLines(fileText, hunk)).filter((span): span is LineSpan => span !== null)
    return spans.length ? { structuredPatch: spans.map((span) => ({ newStart: span.start, newLines: span.count })) } : undefined
}

function patchRecords(record: JsonObject, patch: string, isPost: boolean, readFile: ReadFile): JsonObject[] {
    const cwd = text(record.workspace_cwd) ?? text(record.cwd) ?? process.cwd()
    return parsePatch(patch)
        .filter((file) => file.kind !== 'delete')
        .map((file, i) => {
            const shaped: JsonObject = { ...record, tool_use_id: `${text(record.tool_use_id) ?? 'patch'}#${i}`, tool_name: file.kind === 'add' ? 'Write' : 'Edit', tool_input: { file_path: file.path } }
            const response = isPost ? patchResponse(file, cwd, readFile) : undefined
            return response === undefined ? shaped : { ...shaped, tool_response: response }
        })
}

type ToolCall = { tool: string; input: JsonObject; output: string | null }

function toolRecords(record: JsonObject, { tool, input, output }: ToolCall, readFile: ReadFile): JsonObject[] {
    const command = text(input.command) ?? ''
    if (tool === 'Bash') return [shellRecord(record, command, output)]
    if (tool === 'apply_patch') return patchRecords(record, command, output !== null, readFile)
    if (/wait_agent$/.test(tool)) return []
    if (/spawn_agent$/.test(tool)) return [{ ...record, tool_name: 'Agent', tool_input: { description: text(input.task_name) ?? 'subagent' } }]
    return [record]
}

export function fromCodex(payload: JsonObject, readFile: ReadFile): JsonObject[] {
    if (payload.hook_event_name === 'SubagentStart' || payload.hook_event_name === 'SessionEnd') return []
    const tool = text(payload.tool_name)
    if (!tool) return [payload]
    const isPost = payload.hook_event_name === 'PostToolUse'
    const output = isPost ? outputText(payload.tool_response) : null
    if (output !== null && SANDBOX_FAILURE.test(output)) return [{ ...payload, hook_event_name: 'PostToolUseFailure', error: 'The sandbox could not start, so the command was retried' }]
    return toolRecords(payload, { tool, input: isObject(payload.tool_input) ? payload.tool_input : {}, output }, readFile)
}
