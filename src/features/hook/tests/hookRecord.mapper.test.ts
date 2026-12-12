import { MAX_STRING_LENGTH, parseHookPayload, sessionFileName, toHookRecord } from '@/src/features/hook/hookRecord.mapper'

describe('toHookRecord', () => {
    test('drops file contents and the last assistant message, and stamps the time', () => {
        const payload = {
            session_id: 's1',
            last_assistant_message: 'done',
            tool_input: { file_path: '/p/a.ts', content: 'whole file' },
            tool_response: { originalFile: 'old', file: { filePath: '/p/a.ts', content: 'whole file', numLines: 3 } },
        }

        expect(toHookRecord(payload, 42)).toEqual({
            session_id: 's1',
            tool_input: { file_path: '/p/a.ts' },
            tool_response: { file: { filePath: '/p/a.ts', numLines: 3 } },
            ts: 42,
        })
    })

    test('keeps the end of long command output and errors, where results and failures are', () => {
        const long = `${'a'.repeat(3000)}2 passed`

        const record = toHookRecord({ tool_response: { stdout: long, stderr: long }, error: long }, 1)

        expect(record.tool_response).toEqual({ stdout: expect.stringMatching(/^….*2 passed$/), stderr: expect.stringMatching(/2 passed$/) })
        expect(record.error).toMatch(/2 passed$/)
        expect((record.error as string).length).toBeLessThanOrEqual(MAX_STRING_LENGTH)
    })

    test('caps the start of any other long string', () => {
        const record = toHookRecord({ prompt: 'b'.repeat(5000) }, 1)

        expect(record.prompt).toBe(`${'b'.repeat(MAX_STRING_LENGTH)}…[truncated]`)
    })

    test('keeps a tool response that is plain text, like an MCP result', () => {
        expect(toHookRecord({ tool_response: 'Echo: shark' }, 1).tool_response).toBe('Echo: shark')
    })
})

describe('parseHookPayload', () => {
    test.each([['not json'], ['[1, 2]'], ['"text"'], ['']])('ignores %p', (text) => {
        expect(parseHookPayload(text)).toBeNull()
    })
})

describe('sessionFileName', () => {
    test('names the file after a safe session id', () => {
        expect(sessionFileName({ session_id: '8379e711-507e' })).toBe('8379e711-507e.jsonl')
    })

    test.each([[{}], [{ session_id: '../../etc/passwd' }], [{ session_id: 7 }]])('falls back to unknown for %p', (payload) => {
        expect(sessionFileName(payload)).toBe('unknown.jsonl')
    })
})
