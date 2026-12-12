import { describe, pick } from './oceanLayout.browser.mjs'

const tooltip = document.getElementById('tooltip')
const searchInput = document.getElementById('search')

function showTooltip(node, e) {
    const { title, detail } = describe(node)
    tooltip.querySelector('.title').textContent = title
    tooltip.querySelector('.detail').textContent = detail
    tooltip.hidden = false
    const x = Math.min(e.clientX + 14, window.innerWidth - tooltip.offsetWidth - 8)
    const y = Math.min(e.clientY + 16, window.innerHeight - tooltip.offsetHeight - 8)
    tooltip.style.transform = `translate(${x}px, ${y}px)`
}

function nodeAt(app, e) {
    const [wx, wy] = app.camera.toWorld(e.clientX, e.clientY)
    return pick(app.state.ocean.root, app.camera, wx, wy)
}

function updateHover(app, e) {
    const node = nodeAt(app, e)
    app.state.hover = node.depth === 0 ? null : node
    if (app.state.hover) showTooltip(app.state.hover, e)
    else tooltip.hidden = true
}

function bindPointer(app) {
    const { canvas, camera, state } = app
    let drag = null
    canvas.addEventListener('pointerdown', (e) => {
        drag = { x: e.clientX, y: e.clientY, cx: camera.x, cy: camera.y, moved: false }
        canvas.setPointerCapture(e.pointerId)
    })
    canvas.addEventListener('pointermove', (e) => {
        if (drag && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 3) drag.moved = true
        if (drag?.moved) {
            camera.flight = null
            camera.x = drag.cx - (e.clientX - drag.x) / camera.k
            camera.y = drag.cy - (e.clientY - drag.y) / camera.k
            if (state.follow) app.setToggle('follow', false)
            app.leaveFit()
            state.followTouched = true
            canvas.classList.add('dragging')
        }
        updateHover(app, e)
    })
    canvas.addEventListener('pointerup', () => {
        drag = null
        canvas.classList.remove('dragging')
    })
    canvas.addEventListener('pointerleave', () => {
        state.hover = null
        tooltip.hidden = true
    })
}

function visit(app, node) {
    app.focusNode(node, true)
    app.select(node)
}

function bindZoom(app) {
    const { canvas, camera } = app
    canvas.addEventListener(
        'wheel',
        (e) => {
            e.preventDefault()
            app.leaveFit()
            camera.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0016)), app.zoomLimits())
            updateHover(app, e)
        },
        { passive: false },
    )
    canvas.addEventListener('dblclick', (e) => visit(app, nodeAt(app, e)))
}

function search(app) {
    const query = searchInput.value.trim()
    if (!query) return
    const lower = query.toLowerCase()
    const node = app.state.ocean.files.get(query) ?? app.state.files.find((f) => f.path.toLowerCase().includes(lower))
    if (!node) return
    visit(app, node)
    searchInput.blur()
}

function onKey(app, e) {
    if (e.target === searchInput) return
    if (e.key === 'f') app.buttons.follow.click()
    else if (e.key === '0') app.fitAll()
    else if (e.key === '/') {
        e.preventDefault()
        searchInput.focus()
    } else if (e.key === 'Escape') app.escape()
}

function bindControls(app) {
    const { buttons, state } = app
    searchInput.addEventListener('change', () => search(app))
    searchInput.addEventListener('keydown', (e) => e.key === 'Enter' && search(app))
    buttons.follow.addEventListener('click', () => {
        state.followTouched = true
        app.setToggle('follow', !state.follow)
        if (!state.follow) return
        app.leaveFit()
        app.followShark()
    })
    buttons.fit.addEventListener('click', app.fitAll)
    window.addEventListener('resize', app.resize)
    window.addEventListener('keydown', (e) => onKey(app, e))
}

export function bindInput(app) {
    bindPointer(app)
    bindZoom(app)
    bindControls(app)
}
