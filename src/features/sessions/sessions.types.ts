export enum HookEventName {
    SessionStart = 'SessionStart',
    UserPromptSubmit = 'UserPromptSubmit',
    PreToolUse = 'PreToolUse',
    PostToolUse = 'PostToolUse',
    PostToolUseFailure = 'PostToolUseFailure',
    SubagentStop = 'SubagentStop',
    Stop = 'Stop',
}

export enum SharkEventKind {
    SessionStart = 'sessionStart',
    Prompt = 'prompt',
    ToolStart = 'toolStart',
    ToolEnd = 'toolEnd',
    SubagentStop = 'subagentStop',
    Stop = 'stop',
}

export enum ToolName {
    Read = 'Read',
    Edit = 'Edit',
    MultiEdit = 'MultiEdit',
    Write = 'Write',
    NotebookEdit = 'NotebookEdit',
    Grep = 'Grep',
    Glob = 'Glob',
    Bash = 'Bash',
    Agent = 'Agent',
    Task = 'Task',
    WebFetch = 'WebFetch',
    WebSearch = 'WebSearch',
}

export const MCP_TOOL_PREFIX = 'mcp__'

export const MCP_TARGET_PREFIX = 'mcp:'

export const MAX_EVENT_TARGETS = 60

export const RESULT_CAPTION_TOOLS: string[] = [ToolName.Grep, ToolName.Glob, ToolName.Edit, ToolName.MultiEdit]

export const LATEST_TAIL_BYTES = 64 * 1024

export const MAX_CAPTION_DETAIL = 80

export const STREAM_PATH = '/api/stream'

export const STREAM_POLL_MS = 200

export const STREAM_HEARTBEAT_MS = 15000

export type SharkTarget = {
    path: string
    outside: boolean
    line: number | null
    endLine: number | null
}

export type SharkEvent = {
    id: string
    ts: number
    sessionId: string
    agentId: string | null
    agentType: string | null
    agent: string
    kind: SharkEventKind
    tool: string | null
    toolUseId: string | null
    caption: string
    targets: SharkTarget[]
    spawnedAgentId: string | null
    mapName: string | null
    reviewName: string | null
    testResult: TestResult | null
    isSearch: boolean
}

export const DEFAULT_SHARK_FOLDER = '.codeshark'

export const MAPS_SUBFOLDER = 'maps'

export const REVIEWS_SUBFOLDER = 'reviews'

export type SessionSummary = {
    sessionId: string
    title: string | null
    startedAt: number
    updatedAt: number
    eventCount: number
    toolCount: number
}

export type SessionFile = {
    sessionId: string
    size: number
}

export type PathContext = {
    baseDir: string
    cwd: string
}

export type TestResult = {
    passed: number
    failed: number
}
