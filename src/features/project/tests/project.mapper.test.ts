import { toProjectConfig } from '@/src/features/project/project.mapper'
import { findProjectRoot } from '@/src/features/project/projectRoot.mapper'

describe('findProjectRoot', () => {
    test('prefers the nearest folder with a Code Shark config over a closer git repo', () => {
        const existing = new Set(['/work/sandbox/.codeshark.json', '/work/sandbox/web/.git'])

        expect(findProjectRoot('/work/sandbox/web/src', (path) => existing.has(path))).toBe('/work/sandbox')
    })

    test('uses the nearest git repo when there is no config', () => {
        const existing = new Set(['/work/petshop/.git'])

        expect(findProjectRoot('/work/petshop/src/orders', (path) => existing.has(path))).toBe('/work/petshop')
    })

    test('falls back to the starting folder', () => {
        expect(findProjectRoot('/tmp/scratch', () => false)).toBe('/tmp/scratch')
    })
})

describe('toProjectConfig', () => {
    test('defaults to the whole project on port 7777 with data in .codeshark', () => {
        expect(toProjectConfig('/work/petshop', null)).toEqual({
            baseDir: '/work/petshop',
            dataDir: '/work/petshop/.codeshark',
            roots: ['.'],
            skip: [],
            port: 7777,
        })
    })

    test('reads roots and skipped folders, tidying their slashes', () => {
        const config = toProjectConfig('/work/sandbox', JSON.stringify({ roots: ['./web/', 'backend'], skip: ['web/system/'], port: 8000 }))

        expect(config).toMatchObject({ roots: ['web', 'backend'], skip: ['web/system'], port: 8000 })
    })

    test('lets the PORT environment variable win', () => {
        expect(toProjectConfig('/work/petshop', '{"port": 8000}', '9000').port).toBe(9000)
    })

    test.each([
        ['a root outside the project', { roots: ['../other'] }],
        ['an absolute root', { roots: ['/etc'] }],
        ['no roots', { roots: [] }],
        ['a port out of range', { port: 70000 }],
    ])('rejects %s', (_, file) => {
        expect(() => toProjectConfig('/work/petshop', JSON.stringify(file))).toThrow('.codeshark.json is not valid')
    })
})
