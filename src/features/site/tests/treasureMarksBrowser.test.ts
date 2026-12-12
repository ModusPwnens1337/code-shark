import MARKS_SCRIPT from '@/src/features/site/treasureMarks.browser.mjs'
import { loadBrowserModule } from '@/src/features/site/tests/browserModule.mock'

type Node = { path: string; x: number; y: number; r: number }
type Mark = { done?: boolean; type: string; x: number; y: number; r: number; file: string | null; why: string; label: string; found: boolean }
type Marks = { change: (Mark | null)[]; create: (Mark | null)[]; risks: (Mark | null)[]; unplanned?: (Mark | null)[] }
type Progress = { done: Set<string>; total: number; unplanned: string[] }
type MarksModule = {
    markTreasure(ocean: unknown, map: unknown, progress?: Progress): Marks
    planProgress(map: unknown, edited: Set<string>, roots: string[]): Progress
    placedMarks(marks: Marks): Mark[]
    frameOf(marks: Mark[]): { x: number; y: number; width: number; height: number } | null
}

const controller: Node = { path: 'web/app/controllers/api/PetsController.php', x: 100, y: 100, r: 10 }
const pages: Node = { path: 'web/ui/src/pages', x: 500, y: 300, r: 80 }
const NODES = new Map([controller, pages].map((node) => [node.path, node]))

function findNode(_: unknown, path: string): Node | null {
    let current = path
    while (current) {
        const node = NODES.get(current)
        if (node) return node
        current = current.includes('/') ? current.slice(0, current.lastIndexOf('/')) : ''
    }
    return null
}

const plantingSpot = (dir: Node) => ({ x: dir.x + 10, y: dir.y + 10, r: 5 })

const { markTreasure, placedMarks, frameOf, planProgress } = loadBrowserModule<MarksModule>(MARKS_SCRIPT, ['markTreasure', 'placedMarks', 'frameOf', 'planProgress'], {
    findNode,
    plantingSpot,
})

const MAP = {
    change: [
        { file: controller.path, why: 'Self-service endpoints' },
        { file: 'web/ui/src/pages/profile/Profile.vue', why: 'Not written yet' },
    ],
    create: [{ file: 'web/ui/src/pages/petProfile/PetProfile.vue', why: 'The new page' }],
    risks: [
        { text: 'Roles stay admin-only', file: controller.path },
        { text: 'Nowhere in particular', file: null },
    ],
}

describe('markTreasure', () => {
    test('flags files to change, puts chests where new files will grow and buoys beside risky files', () => {
        const marks = markTreasure({}, MAP)

        expect(marks.change).toEqual([
            expect.objectContaining({ type: 'flag', x: 100, y: 100, label: 'PetsController.php', found: true }),
            expect.objectContaining({ type: 'flag', x: 510, y: 310, found: false }),
        ])
        expect(marks.create).toEqual([expect.objectContaining({ type: 'chest', x: 510, y: 310, label: 'PetProfile.vue', why: 'The new page' })])
        expect(marks.risks[0]).toEqual(expect.objectContaining({ type: 'buoy', x: 107.5, y: 92.5, why: 'Roles stay admin-only' }))
        expect(marks.risks[1]).toBeNull()
    })

    test('leaves out entries the ocean cannot place and frames the rest', () => {
        const marks = placedMarks(
            markTreasure(
                {},
                {
                    change: [
                        { file: controller.path, why: '' },
                        { file: 'nowhere/at/all.php', why: '' },
                    ],
                    create: [],
                    risks: [],
                },
            ),
        )

        expect(marks).toHaveLength(1)
        expect(frameOf(marks)).toEqual({ x: 100, y: 100, width: 20, height: 20 })
        expect(frameOf([])).toBeNull()
    })
})

describe('planProgress', () => {
    const edited = new Set([controller.path, 'web/ui/src/pages/petProfile/PetProfile.vue', 'web/ui/src/pages/stray/Stray.vue', 'plans/shop-42.md'])

    test('counts planned files that were edited and lists code edits the plan did not mention', () => {
        const progress = planProgress(MAP, edited, ['web', 'backend'])

        expect([...progress.done]).toEqual([controller.path, 'web/ui/src/pages/petProfile/PetProfile.vue'])
        expect(progress.total).toBe(3)
        expect(progress.unplanned).toEqual(['web/ui/src/pages/stray/Stray.vue'])
    })

    test('with the whole project as the root, counts any edit except hidden and outside files', () => {
        const progress = planProgress(MAP, new Set(['src/app.ts', '.codeshark/maps/a.json', '/tmp/x.ts']), ['.'])

        expect(progress.unplanned).toEqual(['src/app.ts'])
    })

    test('ticks off finished marks and adds a stray mark for each unplanned edit', () => {
        const marks = markTreasure({}, MAP, planProgress(MAP, edited, ['web', 'backend']))

        expect(marks.change.map((mark) => mark?.done)).toEqual([true, false])
        expect(marks.create[0]?.done).toBe(true)
        expect(marks.unplanned).toEqual([expect.objectContaining({ type: 'stray', label: 'Stray.vue', x: 510, y: 310 })])
        expect(placedMarks(marks)).toHaveLength(5)
    })
})
