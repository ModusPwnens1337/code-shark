import PLAYER_SCRIPT from '@/src/features/site/replayPlayer.browser.mjs'
import { loadBrowserModule } from '@/src/features/site/tests/browserModule.mock'

type Event = { id: string; ts: number }
type Player = {
    duration: number
    cursor: number
    playing: boolean
    speed: number
    ended: boolean
    advance(dt: number): Event[]
    seek(time: number): { rewind: boolean; events: Event[] }
    play(): { rewind: boolean; events: Event[] } | null
}
type PlayerModule = {
    MAX_GAP_SECONDS: number
    buildTimeline(events: Event[]): { event: Event; at: number }[]
    ReplayPlayer: new (events: Event[]) => Player
}

const { MAX_GAP_SECONDS, buildTimeline, ReplayPlayer } = loadBrowserModule<PlayerModule>(PLAYER_SCRIPT, [
    'MAX_GAP_SECONDS',
    'buildTimeline',
    'ReplayPlayer',
    'SPEEDS',
])

const EVENTS: Event[] = [
    { id: 'a', ts: 10_000 },
    { id: 'b', ts: 11_000 },
    { id: 'c', ts: 611_000 },
    { id: 'd', ts: 612_000 },
]

function ids(events: Event[]): string[] {
    return events.map((event) => event.id)
}

describe('buildTimeline', () => {
    test('keeps short gaps and squeezes long idle gaps so a replay never sits still', () => {
        expect(buildTimeline(EVENTS).map((entry) => entry.at)).toEqual([0, 1, 1 + MAX_GAP_SECONDS, 2 + MAX_GAP_SECONDS])
    })
})

describe('ReplayPlayer', () => {
    test('plays events as their time comes, faster at a higher speed', () => {
        const player = new ReplayPlayer(EVENTS)
        player.play()

        const first = player.advance(0.5)
        player.speed = 4
        const second = player.advance(0.5)

        expect(ids(first)).toEqual(['a'])
        expect(ids(second)).toEqual(['b'])
        expect(player.cursor).toBe(2.5)
    })

    test('stops at the end', () => {
        const player = new ReplayPlayer(EVENTS)
        player.play()

        const all = player.advance(60)

        expect(ids(all)).toEqual(['a', 'b', 'c', 'd'])
        expect(player.playing).toBe(false)
        expect(player.cursor).toBe(player.duration)
    })

    test('does nothing while paused', () => {
        expect(new ReplayPlayer(EVENTS).advance(10)).toEqual([])
    })

    test('seeking forward plays the skipped events, and seeking back replays from the start', () => {
        const player = new ReplayPlayer(EVENTS)

        const forward = player.seek(1)
        const back = player.seek(0.5)

        expect(forward).toEqual({ rewind: false, events: [EVENTS[0], EVENTS[1]] })
        expect(back).toEqual({ rewind: true, events: [EVENTS[0]] })
    })

    test('pressing play at the end starts over', () => {
        const player = new ReplayPlayer(EVENTS)
        player.play()
        player.advance(60)

        const restart = player.play()

        expect(restart).toEqual({ rewind: true, events: [EVENTS[0]] })
        expect(player.playing).toBe(true)
        expect(ids(player.advance(1))).toEqual(['b'])
    })
})
