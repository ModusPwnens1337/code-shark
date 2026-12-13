import { TreasureMapsService } from '@/src/features/treasureMaps/treasureMaps.service'
import { MockTreasureMapsRepository } from '@/src/features/treasureMaps/tests/treasureMaps.repository.mock'

const BASE = '/home/dev/petshop'

function service(maps: Record<string, unknown>): TreasureMapsService {
    const files = Object.fromEntries(Object.entries(maps).map(([name, map]) => [name, typeof map === 'string' ? map : JSON.stringify(map)]))
    return new TreasureMapsService(new MockTreasureMapsRepository(files), BASE)
}

describe('TreasureMapsService', () => {
    test('reads a map and makes every path relative to the sandbox', async () => {
        const result = await service({
            'pet-profile': {
                title: 'Pet Profile',
                summary: 'Move the pet profile into the shop menu.',
                change: [{ file: `${BASE}/web/app/controllers/api/PetsController.php`, why: 'Self-service endpoints' }],
                create: [{ file: './web/ui/src/pages/petProfile/PetProfile.vue', why: 'The new page' }],
                risks: ['Roles must stay admin-only', { text: 'Photo upload goes to S3', file: 'web/app/libraries/PhotoUpload.php' }],
            },
        }).getMap('pet-profile')

        expect(result).toEqual({
            ok: true,
            map: {
                name: 'pet-profile',
                title: 'Pet Profile',
                summary: 'Move the pet profile into the shop menu.',
                change: [{ file: 'web/app/controllers/api/PetsController.php', why: 'Self-service endpoints' }],
                create: [{ file: 'web/ui/src/pages/petProfile/PetProfile.vue', why: 'The new page' }],
                risks: [
                    { text: 'Roles must stay admin-only', file: null },
                    { text: 'Photo upload goes to S3', file: 'web/app/libraries/PhotoUpload.php' },
                ],
            },
        })
    })

    test('fills in empty lists and reasons left out of the map', async () => {
        const result = await service({ small: { title: 'Small', change: [{ file: 'web/index.php' }] } }).getMap('small')

        expect(result).toMatchObject({ ok: true, map: { summary: '', change: [{ file: 'web/index.php', why: '' }], create: [], risks: [] } })
    })

    test('says when there is no such map', async () => {
        expect(await service({}).getMap('nothing')).toEqual({ ok: false, reason: 'missing', detail: 'No treasure map called nothing' })
    })

    test('refuses names that could leave the maps folder', async () => {
        expect(await service({ '../secrets': { title: 'x' } }).getMap('../secrets')).toMatchObject({ ok: false, reason: 'missing' })
    })

    test('explains a map that is not JSON', async () => {
        expect(await service({ broken: '{ title: ' }).getMap('broken')).toMatchObject({
            ok: false,
            reason: 'invalid',
            detail: expect.stringContaining('not valid JSON'),
        })
    })

    test('explains a map that does not match the format', async () => {
        const result = await service({ wrong: { title: '', change: [{ why: 'no file' }] } }).getMap('wrong')

        expect(result).toMatchObject({ ok: false, reason: 'invalid', detail: expect.stringMatching(/title: .*change\.0\.file: Invalid input/) })
    })
})

describe('getReview', () => {
    test('reads review findings with sandbox paths, a must-fix default and no line when none is given', async () => {
        const review = JSON.stringify({
            title: 'SHOP-42 pre-review',
            findings: [
                { file: `${BASE}/web/ui/src/pages/petProfile/PetProfile.vue`, line: 42, severity: 'nit', text: 'Rename the ref', source: 'copilot' },
                { file: 'web/app/controllers/api/PetsController.php', text: 'Check the permission' },
            ],
        })

        const result = await new TreasureMapsService(new MockTreasureMapsRepository({}, { 'shop-42': review }), BASE).getReview('shop-42')

        expect(result).toEqual({
            ok: true,
            review: {
                name: 'shop-42',
                title: 'SHOP-42 pre-review',
                findings: [
                    { file: 'web/ui/src/pages/petProfile/PetProfile.vue', line: 42, severity: 'nit', text: 'Rename the ref', source: 'copilot' },
                    { file: 'web/app/controllers/api/PetsController.php', line: null, severity: 'must', text: 'Check the permission', source: 'review' },
                ],
            },
        })
    })

    test('says when a review is missing or has an unknown severity', async () => {
        const repository = new MockTreasureMapsRepository({}, { odd: JSON.stringify({ title: 'Odd', findings: [{ file: 'web/a.php', text: 'x', severity: 'maybe' }] }) })
        const reviews = new TreasureMapsService(repository, BASE)

        expect(await reviews.getReview('none')).toEqual({ ok: false, reason: 'missing', detail: 'No review called none' })
        expect(await reviews.getReview('odd')).toMatchObject({ ok: false, reason: 'invalid', detail: expect.stringContaining('findings.0.severity') })
    })
})
