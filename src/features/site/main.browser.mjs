import { Camera } from './camera.browser.mjs'
import { buildOcean } from './oceanLayout.browser.mjs'
import { drawLabels, drawOcean, drawShellActivity } from './oceanRenderer.browser.mjs'
import { Ambience } from './ambience.browser.mjs'
import { Shark, drawShark, swimDirection, tailPoint } from './shark.browser.mjs'
import { LiveView } from './liveView.browser.mjs'
import { SeaEffects } from './seaEffects.browser.mjs'
import { ReplayView } from './replayView.browser.mjs'
import { bindPanels, closePanel, coveredWidth, isPanelOpen, openPanel } from './panels.browser.mjs'
import { TreasureMapView } from './treasureMapView.browser.mjs'
import { CodeViewer } from './codeViewer.browser.mjs'
import { bindInput } from './input.browser.mjs'
import { buildMarkerKey } from './markerKey.browser.mjs'
import { fillLanguageLegend } from './languages.browser.mjs'

const SHARK_LENGTH = 56
const BABY_LENGTH = 30
const BABY_FADE_SECONDS = 2.5
const WAKE_SPEED_STEP = 25
const MAX_EDDIES_PER_SECOND = 14
const MIN_TARGET_PIXELS = 12
const FOLLOW_ZOOM = 6
const NEARBY_SHARE = 0.12
const CODE_TOOLS = { Read: 'read', Edit: 'edit', MultiEdit: 'edit', Write: 'edit' }
const canvas = document.getElementById('ocean')
const ctx = canvas.getContext('2d')
const buttons = { follow: document.getElementById('follow'), fit: document.getElementById('fit') }

const camera = new Camera()
const ambience = new Ambience()
const effects = new SeaEffects()
const state = {
    ocean: null,
    files: [],
    shark: null,
    live: null,
    replay: null,
    treasure: null,
    code: null,
    hover: null,
    focus: null,
    selected: null,
    follow: false,
    fit: false,
    followTouched: false,
    wanderAt: 0,
    dpr: 1,
    last: performance.now(),
}

function resize() {
    state.dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(window.innerWidth * state.dpr)
    canvas.height = Math.round(window.innerHeight * state.dpr)
    camera.resize(window.innerWidth, window.innerHeight)
}

function zoomLimits() {
    const fit = camera.fitK(state.ocean.root)
    return [fit * 0.6, fit * 900]
}

function setToggle(name, on) {
    state[name] = on
    buttons[name].setAttribute('aria-pressed', String(on))
}

function besidePanels(x, k) {
    return x + coveredWidth() / 2 / k
}

function focusNode(node, sendShark = false) {
    if (!node) return
    leaveFit()
    state.focus = node
    const k = camera.fitK(node, node.kind === 'sym' ? 4 : node.kind === 'file' ? 1.8 : 1.15)
    camera.flyTo(besidePanels(node.x, k), node.y, k)
    if (!sendShark) return
    state.shark.swimTo(node.x, node.y, node.r)
    state.wanderAt = performance.now() + 10000
}

function fitAll() {
    const on = !state.fit
    setToggle('fit', on)
    if (!on) return
    state.focus = null
    state.followTouched = true
    setToggle('follow', false)
    camera.flyToNode(state.ocean.root, 1.05, 900)
}

function leaveFit() {
    if (state.fit) setToggle('fit', false)
}

function codeTarget(node) {
    if (node?.kind === 'sym') return { file: node.parent, range: { line: node.data.line, endLine: node.data.end } }
    if (node?.kind === 'file' && !node.shell) return { file: node, range: null }
    return null
}

function showSelectedCode() {
    const focus = state.live.director.focus
    const target = codeTarget(state.selected) ?? codeTarget(focus)
    if (target) state.code.open(target.file, target.range)
    else state.code.showHint()
}

function select(node) {
    state.selected = node
    if (isPanelOpen('code') && codeTarget(node)) showSelectedCode()
}

function escape() {
    if (isPanelOpen('code')) closePanel('code')
    else if (state.focus?.parent) focusNode(state.focus.parent)
}

function nearbyFile() {
    const { shark } = state
    const reach = state.ocean.root.r * NEARBY_SHARE
    const near = state.files.filter((file) => !file.shell && Math.hypot(file.x - shark.x, file.y - shark.y) < reach)
    if (near.length > 1) return near[Math.floor(Math.random() * near.length)]
    return [...state.files].sort((a, b) => Math.hypot(a.x - shark.x, a.y - shark.y) - Math.hypot(b.x - shark.x, b.y - shark.y))[1]
}

function followShark() {
    const active = state.live.isActive(performance.now() / 1000)
    const lead = active ? state.live.director.leadBaby : null
    const focus = active && !lead ? state.live.director.focus : null
    if (focus) {
        flyToFocus(focus)
        return
    }
    const shark = lead ?? state.shark
    const k = Math.max(camera.k, camera.fitK(state.ocean.root) * FOLLOW_ZOOM)
    state.treasure.holding = false
    camera.flyTo(besidePanels(shark.x, k), shark.y, k, 900)
}

function wander(now) {
    if (now < state.wanderAt || !state.shark.arrived || state.replay.active || state.live.isActive(now / 1000)) return
    const file = state.follow ? nearbyFile() : state.files[Math.floor(Math.random() * state.files.length)]
    state.shark.swimTo(file.x, file.y, file.r)
    state.wanderAt = now + 2200 + Math.random() * 2600
}

function drawHover(node) {
    if (!node) return
    const [sx, sy] = camera.toScreen(node.x, node.y)
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0)
    ctx.beginPath()
    ctx.arc(sx, sy, Math.max(node.r * camera.k, 4) + 2, 0, Math.PI * 2)
    ctx.lineWidth = 1.5
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)'
    ctx.stroke()
}

function leaveWake(shark, pose, length, dt) {
    const speed = Math.hypot(shark.vx, shark.vy) * camera.k
    if (Math.random() >= dt * Math.min(speed / WAKE_SPEED_STEP, MAX_EDDIES_PER_SECOND)) return
    const [tx, ty] = tailPoint(pose, length)
    const [wx, wy] = camera.toWorld(tx, ty)
    ambience.addEddy(wx, wy, swimDirection(pose), length * 0.45)
}

function drawOneShark(shark, length, alpha, dt) {
    const [sx, sy] = camera.toScreen(shark.x, shark.y)
    const pose = { x: sx, y: sy, angle: shark.angle, facing: shark.facing, phase: shark.phase }
    drawShark(ctx, pose, length, alpha)
    if (alpha === 1) leaveWake(shark, pose, length, dt)
}

function drawSharkLayer(dt, t) {
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0)
    for (const baby of state.live.director.babies.values()) {
        const alpha = baby.leftAt === null ? 1 : Math.max(0, 1 - (t - baby.leftAt) / BABY_FADE_SECONDS)
        drawOneShark(baby.shark, BABY_LENGTH, alpha, dt)
    }
    drawOneShark(state.shark, SHARK_LENGTH, 1, dt)
}

function frameK(node) {
    const [kMin, kMax] = zoomLimits()
    const wanted = node.kind === 'file' && node.parent ? Math.min(camera.fitK(node.parent, 1.1), camera.fitK(node, 5)) : camera.fitK(node, 1.25)
    const readable = node.kind === 'file' ? MIN_TARGET_PIXELS / node.r : 0
    return Math.min(kMax, Math.max(kMin, wanted, readable))
}

function flyToFocus(node) {
    state.treasure.holding = false
    if (!state.follow) return
    const k = frameK(node)
    camera.flyTo(besidePanels(node.x, k), node.y, k, 1000)
}

function updateSharks(dt, t) {
    state.shark.update(dt, camera.k)
    for (const baby of state.live.director.babies.values()) baby.shark.update(dt, camera.k)
    state.live.director.removeFinishedBabies(t)
    if (!state.follow || state.treasure.holding) return
    const active = state.live.isActive(t)
    const target = (active && state.live.director.leadBaby) || (active && state.live.director.focus) || state.shark
    camera.follow(besidePanels(target.x, camera.k), target.y, dt)
}

function frame(now) {
    const dt = Math.min(0.05, (now - state.last) / 1000)
    const t = now / 1000
    state.last = now
    camera.update(now)
    state.replay.update(t, dt)
    wander(now)
    updateSharks(dt, t)
    ambience.drawBackground(ctx, camera, t, state.dpr)
    const labels = drawOcean(ctx, state.ocean, camera, t, state.dpr)
    effects.draw(ctx, camera, t, state.dpr)
    drawHover(state.hover)
    drawLabels(ctx, labels, state.dpr, state.hover?.path)
    drawShellActivity(ctx, state.ocean, camera, t, state.dpr)
    state.treasure.draw(ctx, t, state.dpr)
    drawSharkLayer(dt, t)
    ambience.drawForeground(ctx, camera, t, dt, state.dpr)
    requestAnimationFrame(frame)
}

function followCode(event, node) {
    const tone = CODE_TOOLS[event.tool]
    if (!tone || node.kind !== 'file' || node.shell) return
    if (tone === 'edit') state.code.invalidate(node.path)
    if (!event.agentId) state.code.follow(node, event.targets[0], tone)
}

function fillFileList() {
    const list = document.getElementById('files')
    const frag = document.createDocumentFragment()
    for (const path of state.ocean.files.keys()) {
        const option = document.createElement('option')
        option.value = path
        frag.appendChild(option)
    }
    list.appendChild(frag)
}

function startLive() {
    const startFollowing = () => {
        if (state.followTouched || state.follow) return
        setToggle('follow', true)
        followShark()
    }
    state.live = new LiveView(state.ocean, state.shark, effects, (node) => focusNode(node))
    state.live.onFirstEvent = startFollowing
    state.live.onFocusChange = flyToFocus
    state.live.onCode = followCode
    state.replay = new ReplayView(state.live, state.ocean, flyToFocus)
    state.replay.onStart = startFollowing
    state.treasure = new TreasureMapView(state.ocean, camera, zoomLimits)
    buildMarkerKey()
    state.treasure.onShow = () => openPanel('map')
    state.live.onMap = (name, quiet) => state.treasure.load(name, { fly: !quiet })
    state.live.onReview = (event, quiet) => state.treasure.loadReview(event,{ fly: !quiet })
    state.live.onReset = () => state.treasure.reset()
    state.live.onEdit = (targets) => state.treasure.noteEdits(targets)
    state.live.onRestore = (sessionId) => state.treasure.restoreFrom(sessionId)
    state.live.connect()
    state.code = new CodeViewer({ onOpen: () => openPanel('code'), isOpen: () => isPanelOpen('code'), onSymbol: (coral) => focusNode(coral, true) })
}

async function init() {
    resize()
    const index = await (await fetch('/api/index')).json()
    state.ocean = buildOcean(index)
    state.files = [...state.ocean.files.values()]
    const { root } = state.ocean
    Object.assign(camera, { x: root.x, y: root.y, k: camera.fitK(root, 1.05) })
    state.shark = new Shark(root.x, root.y)
    startLive()
    bindPanels({ dives: () => state.replay.refreshList(), code: showSelectedCode })
    document.getElementById('stats').textContent = `${index.files.toLocaleString()} reefs · ${index.symbols.toLocaleString()} corals`
    fillLanguageLegend(document.getElementById('languages'), index)
    fillFileList()
    setToggle('follow', state.follow)
    setToggle('fit', state.fit)
    bindInput({ canvas, camera, state, buttons, setToggle, focusNode, fitAll, leaveFit, followShark, zoomLimits, resize, escape, select })
    document.body.classList.toggle('embedded', window.parent !== window)
    document.body.classList.add('ready')
    requestAnimationFrame(frame)
}

init().catch((error) => {
    document.getElementById('loading').textContent = `Could not load the ocean: ${error.message}`
})
