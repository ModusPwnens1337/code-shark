import REVIEW_SCRIPT from '@/src/features/site/reviewMarks.browser.mjs'
import CUES_SCRIPT from '@/src/features/site/seaCues.browser.mjs'
import { loadBrowserModule } from '@/src/features/site/tests/browserModule.mock'
import VIEW_SCRIPT from '@/src/features/site/treasureMapView.browser.mjs'

type Progress = { fixed: number; total: number }
type ReviewEvent = { kind: string; tool: string; reviewName: string | null; mapName: null; targets: { path: string; outside: boolean }[] }
type View = {
    review: unknown
    loadReview(event: ReviewEvent, options: { fly: boolean }): Promise<void>
    noteEdits(targets: ReviewEvent['targets']): void
    restoreFrom(sessionId: string): Promise<void>
    hide(): void
    reset(): void
}

const QUIET = { fly: false }
const PET = { path: 'src/pet.ts', outside: false }
const ORDER = { path: 'src/order.ts', outside: false }

function finding(file: string) {
    return { file, line: null, severity: 'must', text: 'Fix it', source: 'review' }
}

function reviewEvent(tool: string): ReviewEvent {
    return { kind: 'toolEnd', tool, reviewName: 'shop-42', mapName: null, targets: [] }
}

function editEvent(target: typeof PET): ReviewEvent {
    return { ...reviewEvent('Edit'), reviewName: null, targets: [target] }
}

function stubElement() {
    return { hidden: true, classList: { toggle: jest.fn(), remove: jest.fn() }, setAttribute: jest.fn(), addEventListener: jest.fn(), replaceChildren: jest.fn() }
}

function flush(): Promise<void> {
    return new Promise((done) => {
        setImmediate(done)
    })
}

describe('TreasureMapView reviews', () => {
    let review: { name: string; title: string; findings: ReturnType<typeof finding>[] }
    let history: ReviewEvent[]
    let progress: Progress | null
    let view: View

    beforeEach(() => {
        review = { name: 'shop-42', title: 'Pets', findings: [finding(PET.path), finding(ORDER.path)] }
        history = []
        progress = null
        const cues = loadBrowserModule<Record<string, unknown>>(CUES_SCRIPT, ['EDIT_TOOLS', 'plantingSpot'])
        const marks = loadBrowserModule<Record<string, unknown>>(REVIEW_SCRIPT, ['ReviewStart', 'fixedFiles', 'markFindings', 'reviewProgress'], { ...cues, findNode: () => null })
        const { TreasureMapView } = loadBrowserModule<{ TreasureMapView: new (...args: unknown[]) => View }>(VIEW_SCRIPT, ['TreasureMapView'], {
            ...cues,
            ...marks,
            performance,
            document: { body: stubElement(), getElementById: stubElement },
            fetch: async (url: string) => ({ ok: true, json: async () => (url.startsWith('/api/sessions/') ? history : structuredClone(review)) }),
            reviewParts: (_: unknown, __: unknown, latest: Progress) => {
                progress = latest
                return []
            },
        })
        view = new TreasureMapView({}, {}, {})
    })

    test('keeps fixed findings after the map is hidden and the review is opened again', async () => {
        await view.loadReview(reviewEvent('Write'), QUIET)
        view.noteEdits([PET])
        view.hide()
        expect(view.review).toBeNull()
        await view.loadReview(reviewEvent('Read'), QUIET)

        expect(progress).toEqual({ fixed: 1, total: 2 })
    })

    test('counts an edit made while the review is still loading', async () => {
        const loading = view.loadReview(reviewEvent('Write'), QUIET)
        view.noteEdits([PET])
        await loading

        expect(progress).toEqual({ fixed: 1, total: 2 })
    })

    test('starts again when a replay reaches a rewrite, though the file it loads is the same', async () => {
        await view.loadReview(reviewEvent('Write'), QUIET)
        view.noteEdits([PET])
        await view.loadReview(reviewEvent('Write'), QUIET)

        expect(progress).toEqual({ fixed: 0, total: 2 })
    })

    test('keeps fixed findings when a replay jumps past a recheck', async () => {
        const passed = view.loadReview(reviewEvent('Write'), QUIET)
        view.noteEdits([PET])
        await Promise.all([passed, view.loadReview(reviewEvent('Bash'), QUIET)])

        expect(progress).toEqual({ fixed: 1, total: 2 })
    })

    test('starts again when the shell rewrote the review', async () => {
        await view.loadReview(reviewEvent('Bash'), QUIET)
        view.noteEdits([PET])
        review.findings.push(finding('src/staff.ts'))
        await view.loadReview(reviewEvent('Bash'), QUIET)

        expect(progress).toEqual({ fixed: 0, total: 3 })
    })

    test('restores what was fixed since the last rewrite', async () => {
        history = [reviewEvent('Write'), editEvent(PET), reviewEvent('Edit'), editEvent(ORDER), reviewEvent('Bash')]
        await view.restoreFrom('s1')
        await flush()

        expect(progress).toEqual({ fixed: 1, total: 2 })
    })

    test('forgets the review on reset', async () => {
        await view.loadReview(reviewEvent('Write'), QUIET)
        view.noteEdits([PET])
        view.reset()
        await view.loadReview(reviewEvent('Read'), QUIET)

        expect(progress).toEqual({ fixed: 0, total: 2 })
    })
})
