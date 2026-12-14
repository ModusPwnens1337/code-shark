const { GIFEncoder, quantize, applyPalette } = require('gifenc')
const { PNG } = require('pngjs')

function encodeGif(frames, times, { colors = 64, fps = 8, holdMs = 4000 } = {}) {
    const step = 1000 / fps
    const picked = []
    let next = times[0]
    times.forEach((t, i) => {
        if (t >= next || i === times.length - 1) {
            picked.push(i)
            next = t + step
        }
    })
    const decoded = picked.map((i) => PNG.sync.read(frames[i]))
    const sample = Buffer.concat(decoded.filter((_, i) => i % Math.max(1, Math.floor(decoded.length / 10)) === 0).map((png) => png.data))
    const palette = quantize(new Uint8Array(sample), colors - 1)
    const transparentIndex = palette.length
    const fullPalette = [...palette, [0, 0, 0]]
    const gif = GIFEncoder()
    let previous = null
    decoded.forEach((png, n) => {
        const index = applyPalette(new Uint8Array(png.data), palette)
        const frame = previous ? index.map((value, p) => (value === previous[p] ? transparentIndex : value)) : index
        const delay = n === decoded.length - 1 ? holdMs : times[picked[n + 1]] - times[picked[n]]
        gif.writeFrame(frame, png.width, png.height, { palette: fullPalette, delay, transparent: Boolean(previous), transparentIndex, dispose: 1 })
        previous = index
    })
    gif.finish()
    return { bytes: gif.bytes(), frames: decoded.length, seconds: (times[picked[picked.length - 1]] - times[picked[0]] + holdMs) / 1000 }
}

module.exports = { encodeGif }
