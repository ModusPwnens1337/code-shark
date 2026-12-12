import { defaultFolders, folderLines, toRoots, toggleFolders } from '@/src/features/setup/folderChoice.mapper'

const SANDBOX = [
    { name: 'backend', isRepo: true, sourceFiles: 812 },
    { name: 'mobile-ios', isRepo: true, sourceFiles: 1436 },
    { name: 'scripts', isRepo: false, sourceFiles: 4 },
    { name: 'web', isRepo: true, sourceFiles: 3204 },
]

const SINGLE_REPO = [
    { name: 'src', isRepo: false, sourceFiles: 40 },
    { name: 'tests', isRepo: false, sourceFiles: 12 },
]

describe('defaultFolders', () => {
    test('picks the nested repos when there are some', () => {
        expect([...defaultFolders(SANDBOX, null)]).toEqual(['backend', 'mobile-ios', 'web'])
    })

    test('picks every folder with code in a single repo', () => {
        expect([...defaultFolders(SINGLE_REPO, null)]).toEqual(['src', 'tests'])
    })

    test('keeps the folders already chosen when init runs again', () => {
        expect([...defaultFolders(SANDBOX, ['web', 'scripts'])]).toEqual(['scripts', 'web'])
    })
})

describe('toggleFolders', () => {
    test('switches folders by number or name and ignores anything else', () => {
        const chosen = toggleFolders(SANDBOX, new Set(['backend', 'web']), '1 3, mobile-ios 99 nope')

        expect([...chosen].sort()).toEqual(['mobile-ios', 'scripts', 'web'])
    })
})

describe('toRoots', () => {
    test('lists the chosen folders', () => {
        expect(toRoots(SANDBOX, new Set(['web', 'backend']))).toEqual(['backend', 'web'])
    })

    test('uses the whole project when a single repo keeps every folder', () => {
        expect(toRoots(SINGLE_REPO, new Set(['src', 'tests']))).toEqual(['.'])
    })

    test('lists folders when a single repo leaves one out', () => {
        expect(toRoots(SINGLE_REPO, new Set(['src']))).toEqual(['src'])
    })
})

describe('folderLines', () => {
    test('shows a numbered checklist with file counts and which folders are repos', () => {
        expect(folderLines([...SANDBOX, { name: 'tools', isRepo: false, sourceFiles: 1 }], new Set(['web']))).toEqual([
            '   1. [ ] backend     812 code files  (its own git repo)',
            '   2. [ ] mobile-ios  1,436 code files  (its own git repo)',
            '   3. [ ] scripts     4 code files',
            '   4. [x] web         3,204 code files  (its own git repo)',
            '   5. [ ] tools       1 code file',
        ])
    })
})
