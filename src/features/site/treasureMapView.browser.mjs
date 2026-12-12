import { frameOf, markTreasure, placedMarks, planProgress } from './treasureMarks.browser.mjs'
import { fixedFiles, markFindings, reviewProgress } from './reviewMarks.browser.mjs'
import { errorParts, mapHead, mapSections, reviewParts } from './treasurePanel.browser.mjs'
import { drawTreasure } from './treasureRenderer.browser.mjs'
import { coveredWidth } from './panels.browser.mjs'

const FRAME_PADDING = 1.35
const EDIT_TOOLS = ['Edit', 'MultiEdit', 'Write']
const RESTORED_AT = -1000

async function fetchNamed(kind, name) {
    const response = await fetch(`/api/${kind}/${encodeURIComponent(name)}`)
    const body = await response.json()
    return response.ok ? { ok: true, value: body } : { ok: false, detail: body.error ?? 'It could not be read' }
}

export class TreasureMapView {
    constructor(ocean, camera, zoomLimits) {
        this.ocean = ocean
        this.camera = camera
        this.zoomLimits = zoomLimits
        this.map = null
        this.review = null
        this.problem = null
        this.marks = []
        this.edits = new Map()
        this.editSeq = 0
        this.reviewSeq = 0
        this.holding = false
        this.loadIds = { maps: 0, reviews: 0 }
        this.onShow = null
        this.body = document.getElementById('map-body')
        this.toggle = document.getElementById('map-toggle')
        document.getElementById('map-hide').addEventListener('click', () => this.hide())
    }

    load(name, options) {
        return this.loadNamed('maps', 'Map', name, options)
    }

    loadReview(name, options) {
        this.reviewSeq = this.editSeq
        return this.loadNamed('reviews', 'Review', name, options)
    }

    async restoreFrom(sessionId) {
        const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`).catch(() => null)
        if (!response?.ok || this.map || this.review) return
        let mapName = null
        let review = null
        for (const event of await response.json()) {
            if (event.kind !== 'toolEnd') continue
            if (EDIT_TOOLS.includes(event.tool)) this.noteEdits(event.targets, RESTORED_AT)
            if (event.mapName) mapName = event.mapName
            if (event.reviewName) review = { name: event.reviewName, seq: this.editSeq }
        }
        if (mapName) this.load(mapName, { fly: false, restoring: true })
        if (review) {
            this.loadReview(review.name, { fly: false, restoring: true })
            this.reviewSeq = review.seq
        }
    }

    async loadNamed(kind, label, name, { fly = true, restoring = false } = {}) {
        const loadId = ++this.loadIds[kind]
        const result = await fetchNamed(kind, name)
        if (loadId !== this.loadIds[kind] || (restoring && !result.ok)) return
        this.problem = result.ok ? null : errorParts(label, name, result.detail)
        if (result.ok && kind === 'maps') this.map = result.value
        if (result.ok && kind === 'reviews') this.review = result.value
        this.refresh()
        this.toggle.hidden = false
        this.onShow?.()
        if (fly) this.frameAll(kind === 'reviews' ? 'jelly' : null)
    }

    noteEdits(targets, t = performance.now() / 1000) {
        const code = targets.filter((target) => !target.outside)
        code.forEach((target) => this.edits.set(target.path, { seq: ++this.editSeq, t }))
        if (code.length && (this.map || this.review)) this.refresh()
    }

    refresh() {
        const onPick = (mark) => this.flyToMark(mark)
        const map = this.map ? this.mapView(onPick) : { head: [], sections: [], marks: [] }
        const review = this.review ? this.reviewView(onPick) : { parts: [], marks: [] }
        this.marks = [...map.marks, ...review.marks]
        document.body.classList.toggle('has-treasure', Boolean(this.map || this.review))
        this.body.replaceChildren(...(this.problem ?? []), ...map.head, ...review.parts, ...map.sections)
    }

    mapView(onPick) {
        const progress = planProgress(this.map, new Set(this.edits.keys()), this.ocean.index.roots)
        const marks = markTreasure(this.ocean, this.map, progress)
        return { head: mapHead(this.map, progress), sections: mapSections(this.map, marks, progress, onPick), marks: placedMarks(marks) }
    }

    reviewView(onPick) {
        const fixed = fixedFiles(this.edits, this.reviewSeq)
        const marks = markFindings(this.ocean, this.review, fixed, this.edits)
        const parts = reviewParts(this.review, marks, reviewProgress(this.review, fixed), onPick, !this.map)
        return { parts, marks: marks.filter(Boolean) }
    }

    reset() {
        this.edits = new Map()
        this.editSeq = 0
        this.reviewSeq = 0
        this.hide()
    }

    hide() {
        this.loadIds.maps++
        this.loadIds.reviews++
        this.holding = false
        this.map = null
        this.review = null
        this.problem = null
        this.marks = []
        document.body.classList.remove('has-treasure')
        this.toggle.hidden = true
        document.body.classList.remove('map-open')
        this.toggle.setAttribute('aria-pressed', 'false')
    }

    frameAll(onlyType = null) {
        const frame = frameOf(this.marks.filter((mark) => mark.fixedAt == null && (!onlyType || mark.type === onlyType)))
        if (!frame) return
        const [kMin, kMax] = this.zoomLimits()
        const covered = coveredWidth()
        const visibleWidth = Math.max(this.camera.w - covered, this.camera.w * 0.4)
        const fit = Math.min(visibleWidth / (frame.width * FRAME_PADDING), this.camera.h / (frame.height * FRAME_PADDING))
        const k = Math.min(kMax, Math.max(kMin, fit))
        this.holding = true
        this.camera.flyTo(frame.x + covered / 2 / k, frame.y, k, 1400)
    }

    flyToMark(mark) {
        const [, kMax] = this.zoomLimits()
        this.camera.flyTo(mark.x, mark.y, Math.min(kMax, Math.max(this.camera.k, 60 / Math.max(mark.r, 1))), 900)
    }

    draw(ctx, t, dpr) {
        drawTreasure(ctx, this.marks, this.camera, t, dpr)
    }
}
