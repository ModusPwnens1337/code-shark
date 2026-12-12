import LAYOUT_SCRIPT from '@/src/features/site/oceanLayout.browser.mjs'
import { loadBrowserModule } from '@/src/features/site/tests/browserModule.mock'

type LayoutModule = { shellDetail(shell: { mcp?: boolean; touched?: Map<string, number> }): string }

const { shellDetail } = loadBrowserModule<LayoutModule>(LAYOUT_SCRIPT, ['shellDetail'], { WORLD_SIZE: 4000 })

describe('shellDetail', () => {
    test('explains an untouched shell', () => {
        expect(shellDetail({})).toBe('A shell on the shore: files outside the mapped code')
    })

    test('lists the files touched there, most visited first', () => {
        const touched = new Map([
            ['MEMORY.md', 1],
            ['prefer-short-names.md', 3],
        ])

        expect(shellDetail({ touched })).toBe('2 files this session: prefer-short-names.md ×3, MEMORY.md')
    })

    test('counts calls on an MCP dock', () => {
        const touched = new Map([
            ['get task', 3],
            ['create task', 4],
        ])

        expect(shellDetail({ mcp: true, touched })).toBe('7 calls this session: create task ×4, get task ×3')
    })

    test('says how many more there are past six', () => {
        const touched = new Map(Array.from({ length: 8 }, (_, i) => [`f${i}.md`, 1]))

        expect(shellDetail({ touched })).toBe('8 files this session: f0.md, f1.md, f2.md, f3.md, f4.md, f5.md and 2 more')
    })
})
