const { chromium } = require('playwright')
const { encodeGif } = require('./encodeGif.cjs')
const fs = require('fs')

const URL = process.argv[2] ?? 'http://localhost:7800/'
const OUT = process.argv[3] ?? 'docs/demo.gif'
const WIDTH = Number(process.env.GIF_WIDTH ?? 720)
const HEIGHT = Math.round(WIDTH * 0.6)
const FPS = Number(process.env.GIF_FPS ?? 12)
const MAX_SECONDS = Number(process.env.MAX_SECONDS ?? 90)
const HOLD_END_MS = 3000

async function finished(page) {
    return page.evaluate(() => {
        const text = document.getElementById('replay-time')?.textContent ?? ''
        const [now, total] = text.split('/').map((part) => part.trim())
        return Boolean(now && total && now === total)
    })
}

;(async () => {
    const browser = await chromium.launch()
    const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: Number(process.env.GIF_SCALE ?? 0.8) })
    await page.clock.install()
    await page.goto(URL)
    await page.waitForFunction(() => document.body.classList.contains('ready'))
    if (await page.isVisible('#map-hide')) await page.click('#map-hide')
    await page.click('#dives-toggle')
    await page.waitForSelector('#dive-list button')
    await page.click('#dive-list button')
    await page.click('[data-speed="16"]')
    await page.waitForTimeout(300)
    if ((await page.getAttribute('#dives-toggle', 'aria-pressed')) === 'true') await page.click('#dives-toggle')
    await page.clock.pauseAt(new Date(Date.now() + 1000))
    const step = 1000 / FPS
    const frames = []
    const times = []
    let now = 0
    let doneAt = null
    while (now < MAX_SECONDS * 1000) {
        await page.clock.runFor(step)
        now += step
        frames.push(await page.screenshot({ type: 'png' }))
        times.push(now)
        if (!doneAt && (await finished(page))) {
            doneAt = now
            await page.click('#fit')
        }
        if (doneAt && now - doneAt > HOLD_END_MS) break
    }
    await browser.close()
    const result = encodeGif(frames, times, { colors: Number(process.env.GIF_COLORS ?? 64), fps: FPS })
    fs.writeFileSync(OUT, result.bytes)
    console.log(`captured ${frames.length}, wrote ${result.frames} frames, ${result.seconds.toFixed(1)}s, ${(fs.statSync(OUT).size / 1e6).toFixed(1)} MB`)
})()
