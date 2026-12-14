const { chromium } = require('playwright')
const { encodeGif } = require('./encodeGif.cjs')
const fs = require('fs')

const URL = process.argv[2] ?? 'http://localhost:7800/'
const OUT = process.argv[3] ?? 'docs/demo.gif'
const WIDTH = Number(process.env.GIF_WIDTH ?? 720)
const HEIGHT = Math.round(WIDTH * 0.6)
const CAPTURE_MS = Number(process.env.CAPTURE_MS ?? 40)
const MAX_SECONDS = Number(process.env.MAX_SECONDS ?? 90)
const HOLD_END_MS = 3000

function wait(ms) {
    return new Promise((done) => setTimeout(done, ms))
}

async function finished(page) {
    return page.evaluate(() => {
        const text = document.getElementById('replay-time')?.textContent ?? ''
        const [now, total] = text.split('/').map((part) => part.trim())
        return Boolean(now && total && now === total)
    })
}

;(async () => {
    const browser = await chromium.launch()
    const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } })
    await page.goto(URL)
    await page.waitForFunction(() => document.body.classList.contains('ready'))
    await page.click('#dives-toggle')
    await page.waitForSelector('#dive-list button')
    await page.click('#dive-list button')
    await page.click('[data-speed="16"]')
    await page.waitForTimeout(300)
    if ((await page.getAttribute('#dives-toggle', 'aria-pressed')) === 'true') await page.click('#dives-toggle')
    const frames = []
    const times = []
    const started = Date.now()
    let doneAt = null
    while (Date.now() - started < MAX_SECONDS * 1000) {
        frames.push(await page.screenshot({ type: 'png' }))
        times.push(Date.now())
        if (!doneAt && (await finished(page))) {
            doneAt = Date.now()
            await page.click('#fit')
        }
        if (doneAt && Date.now() - doneAt > HOLD_END_MS) break
        await wait(CAPTURE_MS)
    }
    await browser.close()
    const result = encodeGif(frames, times, { colors: Number(process.env.GIF_COLORS ?? 64), fps: Number(process.env.GIF_FPS ?? 8) })
    fs.writeFileSync(OUT, result.bytes)
    console.log(`captured ${frames.length}, wrote ${result.frames} frames, ${result.seconds.toFixed(1)}s, ${(fs.statSync(OUT).size / 1e6).toFixed(1)} MB`)
})()
