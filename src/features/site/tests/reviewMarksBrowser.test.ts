import REVIEW_SCRIPT from '@/src/features/site/reviewMarks.browser.mjs'
import { loadBrowserModule } from '@/src/features/site/tests/browserModule.mock'

type Node = { path: string; x: number; y: number; r: number }
type Edit = { seq: number; t: number }
type Finding = { file: string; line: number | null; severity: string; text: string; source: string }
type Review = { title: string; findings: Finding[] }
type Mark = { type: string; severity: string; x: number; y: number; label: string; fixedAt: number | null }
type ReviewModule = {
    fixedFiles(edits: Map<string, Edit>, sinceSeq: number): Set<string>
    reviewProgress(review: Review, fixed: Set<string>): { fixed: number; total: number }
    markFindings(ocean: unknown, review: Review, fixed: Set<string>, edits: Map<string, Edit>): (Mark | null)[]
}

const page: Node = { path: 'web/ui/src/pages/petProfile/PetProfile.vue', x: 100, y: 100, r: 10 }
const controller: Node = { path: 'web/app/controllers/api/PetsController.php', x: 300, y: 300, r: 20 }
const NODES = new Map([page, controller].map((node) => [node.path, node]))

const { fixedFiles, reviewProgress, markFindings } = loadBrowserModule<ReviewModule>(REVIEW_SCRIPT, ['fixedFiles', 'reviewProgress', 'markFindings'], {
    findNode: (_: unknown, path: string) => NODES.get(path) ?? null,
    plantingSpot: (dir: Node) => dir,
})

function finding(file: string, line: number | null, severity = 'must'): Finding {
    return { file, line, severity, text: 'Fix it', source: 'review' }
}

const REVIEW: Review = {
    title: 'SHOP-42 pre-review',
    findings: [finding(page.path, 12), finding(page.path, 40, 'nit'), finding(controller.path, null), finding('nowhere/else.php', 1)],
}

describe('review marks', () => {
    const edits = new Map<string, Edit>([
        [controller.path, { seq: 2, t: 50 }],
        [page.path, { seq: 5, t: 90 }],
    ])

    test('counts a finding as fixed only when its file was edited after the review', () => {
        const fixed = fixedFiles(edits, 3)

        expect([...fixed]).toEqual([page.path])
        expect(reviewProgress(REVIEW, fixed)).toEqual({ fixed: 2, total: 4 })
    })

    test('puts a jellyfish on each finding, spreads ones that share a file and marks when they were fixed', () => {
        const marks = markFindings({}, REVIEW, fixedFiles(edits, 3), edits)

        expect(marks[0]).toMatchObject({ type: 'jelly', severity: 'must', x: 100, y: 100, label: 'PetProfile.vue:12', fixedAt: 90 })
        expect(marks[1]).toMatchObject({ severity: 'nit', label: 'PetProfile.vue:40', fixedAt: 90 })
        expect([marks[1]?.x, marks[1]?.y]).not.toEqual([100, 100])
        expect(marks[2]).toMatchObject({ label: 'PetsController.php', fixedAt: null })
        expect(marks[3]).toBeNull()
    })
})
