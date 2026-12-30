import { findNode } from './sharkDirector.browser.mjs'
import { EDIT_TOOLS, plantingSpot } from './seaCues.browser.mjs'

const SWIRL = 2.4

function baseName(path) {
    return path.split('/').pop()
}

export function fixedFiles(edits, sinceSeq) {
    return new Set([...edits].filter(([, edit]) => edit.seq > sinceSeq).map(([file]) => file))
}

export class ReviewStart {
    constructor() {
        this.name = null
        this.seq = 0
        this.shown = null
    }

    open(event, seq) {
        if (event.reviewName === this.name && !EDIT_TOOLS.includes(event.tool)) return
        this.name = event.reviewName
        this.seq = seq
        this.shown = null
    }

    show(review, seq) {
        const content = JSON.stringify(review)
        if (this.shown && this.shown !== content) this.seq = seq
        this.shown = content
    }
}

export function reviewProgress(review, fixed) {
    return { fixed: review.findings.filter((finding) => fixed.has(finding.file)).length, total: review.findings.length }
}

function spotFor(ocean, file) {
    const node = findNode(ocean, file)
    if (!node) return null
    return node.path === file ? node : plantingSpot(node, file)
}

export function markFindings(ocean, review, fixed, edits) {
    const crowd = new Map()
    return review.findings.map((finding) => {
        const spot = spotFor(ocean, finding.file)
        if (!spot) return null
        const index = crowd.get(finding.file) ?? 0
        crowd.set(finding.file, index + 1)
        const reach = index ? spot.r * 0.7 : 0
        return {
            type: 'jelly',
            severity: finding.severity,
            x: spot.x + Math.cos(index * SWIRL) * reach,
            y: spot.y + Math.sin(index * SWIRL) * reach,
            r: Math.max(spot.r * 0.35, 2),
            file: finding.file,
            why: finding.text,
            label: finding.line ? `${baseName(finding.file)}:${finding.line}` : baseName(finding.file),
            found: true,
            fixedAt: fixed.has(finding.file) ? edits.get(finding.file).t : null,
        }
    })
}
