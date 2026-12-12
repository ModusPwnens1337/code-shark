export const STREAM_URL = '/api/stream'

function parse(message) {
    try {
        return JSON.parse(message.data)
    } catch {
        return null
    }
}

export function connectLive({ onEvent, onLatest, onStatus }) {
    const source = new EventSource(STREAM_URL)
    source.onopen = () => onStatus(true)
    source.onerror = () => onStatus(false)
    source.onmessage = (message) => {
        const event = parse(message)
        if (event) onEvent(event)
    }
    source.addEventListener('latest', (message) => {
        const event = parse(message)
        if (event) onLatest(event)
    })
    return source
}
