import { panelHtml, portFromOutput, toOpenRequest } from '@/src/extension/extension.mapper'

describe('portFromOutput', () => {
    test('reads the port the server landed on', () => {
        expect(portFromOutput('Project: /work/petshop\nCode Shark is swimming at http://localhost:7781\n')).toBe(7781)
    })

    test('returns nothing until the server is up', () => {
        expect(portFromOutput('Mapped 4 files')).toBeNull()
    })
})

describe('toOpenRequest', () => {
    test('accepts a project file with a line range', () => {
        expect(toOpenRequest({ type: 'codeshark:open', path: 'src/pets/pets.service.ts', line: 3, endLine: 8 })).toEqual({ path: 'src/pets/pets.service.ts', line: 3, endLine: 8 })
    })

    test('keeps a single line when the end is missing or before the start', () => {
        expect(toOpenRequest({ type: 'codeshark:open', path: 'a.ts', line: 9, endLine: 2 })).toEqual({ path: 'a.ts', line: 9, endLine: 9 })
        expect(toOpenRequest({ type: 'codeshark:open', path: 'a.ts' })).toEqual({ path: 'a.ts', line: null, endLine: null })
    })

    test.each([
        ['another message', { type: 'other', path: 'a.ts' }],
        ['an absolute path', { type: 'codeshark:open', path: '/etc/passwd' }],
        ['a path out of the project', { type: 'codeshark:open', path: 'src/../../secret' }],
        ['no path', { type: 'codeshark:open' }],
        ['not an object', 'codeshark:open'],
    ])('refuses %s', (_, message) => {
        expect(toOpenRequest(message)).toBeNull()
    })
})

describe('panelHtml', () => {
    test('frames the ocean and only lets in scripts with the nonce', () => {
        const html = panelHtml('http://localhost:7777/', 'abc123')

        expect(html).toContain('<iframe id="shark" src="http://localhost:7777/"')
        expect(html).toContain("frame-src http://localhost:7777; script-src 'nonce-abc123'")
        expect(html).toContain('<script nonce="abc123">')
    })
})
