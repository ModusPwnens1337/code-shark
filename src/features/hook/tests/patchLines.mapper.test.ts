import { findLines, parsePatch } from '@/src/features/hook/patchLines.mapper'

describe('parsePatch', () => {
    test('reads each file in a patch with the new side of each hunk', () => {
        const patch = [
            '*** Begin Patch',
            '*** Add File: src/pets/pets.constants.ts',
            "+export const SHOP = 'petshop'",
            '*** Update File: README.md',
            '@@',
            ' # Petshop',
            '-The shark swims here.',
            '+The shark swam here.',
            '@@ function adopt',
            '-old',
            '+new',
            '*** Delete File: old.ts',
            '*** Update File: src/a.ts',
            '*** Move to: src/b.ts',
            '@@',
            '+moved',
            '*** End Patch',
        ].join('\n')

        expect(parsePatch(patch)).toEqual([
            { kind: 'add', path: 'src/pets/pets.constants.ts', hunks: [["export const SHOP = 'petshop'"]] },
            { kind: 'update', path: 'README.md', hunks: [['# Petshop', 'The shark swam here.'], ['new']] },
            { kind: 'delete', path: 'old.ts', hunks: [] },
            { kind: 'update', path: 'src/b.ts', hunks: [['moved']] },
        ])
    })

    test('reads nothing from text that is not a patch', () => {
        expect(parsePatch('ls -la')).toEqual([])
    })
})

describe('findLines', () => {
    const file = ['import x', '', 'export function adopt() {', '    return 1', '}', ''].join('\n')

    test('finds where a block of lines sits in the file', () => {
        expect(findLines(file, ['export function adopt() {', '    return 1'])).toEqual({ start: 3, count: 2 })
    })

    test('ignores a trailing empty line from a string that ended with a newline', () => {
        expect(findLines(file, ['}', ''])).toEqual({ start: 5, count: 1 })
    })

    test('finds text that replaced only part of a line', () => {
        expect(findLines(file, ['return 1'])).toEqual({ start: 4, count: 1 })
    })

    test('returns nothing when the block is not there or empty', () => {
        expect(findLines(file, ['missing'])).toBeNull()
        expect(findLines(file, [])).toBeNull()
    })
})
