import { UNPLANNED_WHY } from './treasureMarks.browser.mjs'
import { markerBullet } from './markerKey.browser.mjs'

const MAP_SECTIONS = [
    ['change', 'Change', 'flag'],
    ['create', 'Create', 'chest'],
    ['risks', 'Risks', 'buoy'],
    ['unplanned', 'Unplanned', 'stray'],
]

export function element(tag, className, text) {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text !== undefined) node.textContent = text
    return node
}

function progressBar(done, total, noun) {
    const bar = element('div', 'map-progress')
    const fill = element('span')
    fill.style.width = `${total ? (done / total) * 100 : 0}%`
    bar.append(element('b', '', `${done} of ${total} ${noun}`), element('i'))
    bar.lastChild.append(fill)
    return bar
}

function entryItem({ title, detail, className, mark, onPick, bullet }) {
    const item = element('li', className)
    const button = element('button')
    button.type = 'button'
    button.append(bullet, element('b', '', title))
    if (detail) button.append(element('span', '', detail))
    if (mark && !mark.found) button.append(element('em', '', 'Not in the map yet'))
    if (mark) button.addEventListener('click', () => onPick(mark))
    else button.disabled = true
    item.append(button)
    return item
}

function listSection(heading, icon, items) {
    if (!items.length) return []
    const list = element('ul', `map-list ${icon}`)
    list.append(...items)
    return [element('h4', '', `${heading} (${items.length})`), list]
}

function mapEntries(map, progress, key) {
    if (key === 'unplanned') return progress.unplanned.map((file) => ({ file, why: UNPLANNED_WHY }))
    return map[key]
}

export function mapHead(map, progress) {
    const parts = [element('h3', '', map.title)]
    if (map.summary) parts.push(element('p', 'map-summary', map.summary))
    if (progress.total) parts.push(progressBar(progress.done.size, progress.total, 'files done'))
    return parts
}

export function mapSections(map, marks, progress, onPick) {
    const parts = []
    for (const [key, heading, icon] of MAP_SECTIONS) {
        const isRisk = key === 'risks'
        const items = mapEntries(map, progress, key).map((entry, i) =>
            entryItem({
                title: isRisk ? entry.text : entry.file,
                detail: isRisk ? entry.file : entry.why,
                className: !isRisk && progress.done.has(entry.file) ? 'done' : '',
                bullet: markerBullet(icon, { done: !isRisk && progress.done.has(entry.file) }),
                mark: marks[key][i],
                onPick,
            }),
        )
        parts.push(...listSection(heading, icon, items))
    }
    return parts
}

function findingDetail(finding) {
    return finding.source === 'review' ? finding.text : `${finding.source}: ${finding.text}`
}

export function reviewParts(review, marks, progress, onPick, withTitle) {
    const parts = [element(withTitle ? 'h3' : 'h4', withTitle ? '' : 'review-title', review.title)]
    parts.push(progressBar(progress.fixed, progress.total, 'findings fixed'))
    const items = review.findings.map((finding, i) =>
        entryItem({
            title: finding.line ? `${finding.file}:${finding.line}` : finding.file,
            detail: findingDetail(finding),
            className: `${finding.severity}${marks[i]?.fixedAt != null ? ' done' : ''}`,
            bullet: markerBullet('jelly', { severity: finding.severity, done: marks[i]?.fixedAt != null }),
            mark: marks[i],
            onPick,
        }),
    )
    return [...parts, ...listSection('Findings', 'jelly', items)]
}

export function errorParts(what, name, detail) {
    return [element('h3', '', `${what} ${name} has a problem`), element('p', 'map-error', detail)]
}
