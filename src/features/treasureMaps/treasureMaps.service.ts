import { ZodType, ZodTypeDef } from 'zod'
import { TreasureMapsRepository } from '@/src/features/treasureMaps/treasureMaps.repository'
import { ReviewFileSchema, TreasureMapFileSchema } from '@/src/features/treasureMaps/treasureMaps.schema'
import { toReview, toTreasureMap } from '@/src/features/treasureMaps/treasureMap.mapper'
import { MAP_NAME_PATTERN, ReviewResult, TreasureMapResult } from '@/src/features/treasureMaps/treasureMaps.types'

type Parsed<T> = { ok: true; value: T } | { ok: false; reason: 'missing' | 'invalid'; detail: string }

function parseJson(text: string): { ok: true; value: unknown } | { ok: false; detail: string } {
    try {
        return { ok: true, value: JSON.parse(text) }
    } catch (error) {
        return { ok: false, detail: error instanceof Error ? error.message : 'Not JSON' }
    }
}

function parseFile<T>(text: string | null, schema: ZodType<T, ZodTypeDef, unknown>, noun: string, name: string): Parsed<T> {
    if (text === null) return { ok: false, reason: 'missing', detail: `No ${noun} called ${name}` }
    const json = parseJson(text)
    if (!json.ok) return { ok: false, reason: 'invalid', detail: `The ${noun} is not valid JSON: ${json.detail}` }
    const parsed = schema.safeParse(json.value)
    if (parsed.success) return { ok: true, value: parsed.data }
    const issues = parsed.error.issues.map((issue) => `${issue.path.join('.') || noun}: ${issue.message}`)
    return { ok: false, reason: 'invalid', detail: `The ${noun} does not match the format. ${issues.join('; ')}` }
}

export class TreasureMapsService {
    constructor(
        private readonly repository: TreasureMapsRepository,
        private readonly baseDir: string,
    ) {}

    async getMap(name: string): Promise<TreasureMapResult> {
        const text = MAP_NAME_PATTERN.test(name) ? await this.repository.readMap(name) : null
        const parsed = parseFile(text, TreasureMapFileSchema, 'treasure map', name)
        return parsed.ok ? { ok: true, map: toTreasureMap(name, parsed.value, this.baseDir) } : parsed
    }

    async getReview(name: string): Promise<ReviewResult> {
        const text = MAP_NAME_PATTERN.test(name) ? await this.repository.readReview(name) : null
        const parsed = parseFile(text, ReviewFileSchema, 'review', name)
        return parsed.ok ? { ok: true, review: toReview(name, parsed.value, this.baseDir) } : parsed
    }
}
