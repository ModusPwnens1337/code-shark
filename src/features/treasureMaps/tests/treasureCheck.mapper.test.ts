import { checkMap, checkReview } from '@/src/features/treasureMaps/treasureCheck.mapper'
import { FindingSeverity } from '@/src/features/treasureMaps/treasureMaps.types'

const existing = new Set(['src/pets/pets.service.ts', 'src/pets/PetProfile.vue'])

const exists = (path: string) => existing.has(path)

describe('checkMap', () => {
    test('summarizes a valid map and warns about paths that do not fit', () => {
        const map = {
            name: 'pet-profile',
            title: 'Pet profile',
            summary: '',
            change: [
                { file: 'src/pets/pets.service.ts', why: '' },
                { file: 'src/pets/typo.ts', why: '' },
            ],
            create: [{ file: 'src/pets/PetProfile.vue', why: '' }],
            risks: [{ text: 'Owner details', file: null }],
        }

        expect(checkMap('pet-profile', { ok: true, map }, exists)).toEqual({
            found: true,
            valid: true,
            lines: [
                'Map pet-profile is valid: 2 files to change, 1 file to create, 1 risk.',
                '  Warning: src/pets/typo.ts is listed to change but does not exist. Check the path, or move it to create.',
                '  Note: src/pets/PetProfile.vue is listed to create but already exists.',
            ],
        })
    })

    test('passes on what is wrong with an invalid map, and says nothing about a missing one', () => {
        expect(checkMap('a', { ok: false, reason: 'invalid', detail: 'title: Required' }, exists)).toEqual({ found: true, valid: false, lines: ['Map a: title: Required'] })
        expect(checkMap('a', { ok: false, reason: 'missing', detail: 'No treasure map called a' }, exists)).toEqual({ found: false, valid: false, lines: [] })
    })
})

describe('checkReview', () => {
    test('counts must-fix findings and nits and warns about unknown files', () => {
        const review = {
            name: 'pet-profile',
            title: 'Pet profile review',
            findings: [
                { file: 'src/pets/pets.service.ts', line: 4, severity: FindingSeverity.Must, text: 'x', source: 'review' },
                { file: 'src/gone.ts', line: null, severity: FindingSeverity.Nit, text: 'y', source: 'copilot' },
            ],
        }

        expect(checkReview('pet-profile', { ok: true, review }, exists).lines).toEqual([
            'Review pet-profile is valid: 1 must-fix finding, 1 nit.',
            '  Warning: src/gone.ts has a finding but does not exist. Check the path.',
        ])
    })
})
