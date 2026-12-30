import REVIEW_SCRIPT from '@/src/features/site/reviewMarks.browser.mjs'
import CUES_SCRIPT from '@/src/features/site/seaCues.browser.mjs'
import { loadBrowserModule } from '@/src/features/site/tests/browserModule.mock'

type Node = { path: string; x: number; y: number; r: number }
type Edit = { seq: number; t: number }
type Finding = { file: string; line: number | null; severity: string; text: string; source: string }
type Review = { name?: string; title: string; findings: Finding[] }
type Mark = { type: string; severity: string; x: number; y: number; label: string; fixedAt: number | null }
type Start = { seq: number; open(event: { reviewName: string; tool: string }, seq: number): void; show(review: Review, seq: number): void }
type ReviewModule = {
    ReviewStart: new () => Start
    fixedFiles(edits: Map<string, Edit>, sinceSeq: number): Set<string>
    reviewProgress(review: Review, fixed: Set<string>): { fixed: number; total: number }
    markFindings(ocean: unknown, review: Review, fixed: Set<string>, edits: Map<string, Edit>): (Mark | null)[]
}

const page: Node = { path: 'web/ui/src/pages/petProfile/PetProfile.vue', x: 100, y: 100, r: 10 }
const controller: Node = { path: 'web/app/controllers/api/PetsController.php', x: 300, y: 300, r: 20 }
const NODES = new Map([page, controller].map((node) => [node.path, node]))

const { EDIT_TOOLS } = loadBrowserModule<{ EDIT_TOOLS: string[] }>(CUES_SCRIPT, ['EDIT_TOOLS'])
const NAMES = ['ReviewStart', 'fixedFiles', 'markFindings', 'reviewProgress']
const { ReviewStart, fixedFiles, markFindings, reviewProgress } = loadBrowserModule<ReviewModule>(REVIEW_SCRIPT, NAMES, {
    EDIT_TOOLS,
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

describe('where a review starts', () => {
    function written(): Start {
        const start = new ReviewStart()
        start.open({ reviewName: 'shop-42', tool: 'Write' }, 3)
        return start
    }

    test.each(['Bash', 'Read'])('stays put when %s opens it again', (tool) => {
        const start = written()
        start.open({ reviewName: 'shop-42', tool }, 8)

        expect(start.seq).toBe(3)
    })

    test.each([
        ['shop-42', 'Write'],
        ['shop-42', 'Edit'],
        ['shop-43', 'Bash'],
    ])('moves when %s arrives by %s', (reviewName, tool) => {
        const start = written()
        start.open({ reviewName, tool }, 8)

        expect(start.seq).toBe(8)
    })

    test('moves when a check shows different findings, such as after a rewrite from the shell', () => {
        const start = written()
        start.show(REVIEW, 5)
        start.show({ ...REVIEW, findings: [...REVIEW.findings] }, 8)
        expect(start.seq).toBe(3)

        start.show({ ...REVIEW, findings: REVIEW.findings.slice(1) }, 9)
        expect(start.seq).toBe(9)
    })

    test('stays at the write when a later check is the first to show it', () => {
        const start = written()
        start.show(REVIEW, 3)
        start.open({ reviewName: 'shop-42', tool: 'Write' }, 6)
        start.show({ ...REVIEW, findings: REVIEW.findings.slice(1) }, 8)

        expect(start.seq).toBe(6)
    })
})
