const PANELS = ['log', 'dives', 'map', 'code']
const PANEL_MARGIN = 24

function setPanel(name, open) {
    document.body.classList.toggle(`${name}-open`, open)
    const toggle = document.getElementById(`${name}-toggle`)
    toggle.setAttribute('aria-pressed', String(open))
    if (open) toggle.hidden = false
}

export function openPanel(name) {
    for (const other of PANELS) setPanel(other, other === name)
}

export function closePanel(name) {
    setPanel(name, false)
}

export function isPanelOpen(name) {
    return document.body.classList.contains(`${name}-open`)
}

export function coveredWidth() {
    if (window.innerWidth <= 640) return 0
    const open = PANELS.find(isPanelOpen)
    const panel = open && document.querySelector(`.panel.${open}`)
    return panel ? panel.getBoundingClientRect().width + PANEL_MARGIN : 0
}

export function bindPanels(onOpen = {}) {
    for (const name of PANELS) {
        document.getElementById(`${name}-toggle`).addEventListener('click', () => {
            const open = !isPanelOpen(name)
            for (const other of PANELS) setPanel(other, other === name && open)
            if (open) onOpen[name]?.()
        })
    }
    document.getElementById('dive-list').addEventListener('click', (e) => {
        if (e.target.closest('button')) setPanel('dives', false)
    })
    document.getElementById('code-close').addEventListener('click', () => setPanel('code', false))
}
