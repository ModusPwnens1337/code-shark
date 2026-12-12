import { z } from 'zod'
import { FindingSeverity } from '@/src/features/treasureMaps/treasureMaps.types'

const MapEntrySchema = z.object({ file: z.string().min(1), why: z.string().default('') })

const MapRiskSchema = z.union([
    z.string().transform((text) => ({ text, file: null })),
    z.object({ text: z.string(), file: z.string().nullish() }).transform((risk) => ({ text: risk.text, file: risk.file ?? null })),
])

export const TreasureMapFileSchema = z.object({
    title: z.string().min(1),
    summary: z.string().default(''),
    change: z.array(MapEntrySchema).default([]),
    create: z.array(MapEntrySchema).default([]),
    risks: z.array(MapRiskSchema).default([]),
})

export type TreasureMapFile = z.infer<typeof TreasureMapFileSchema>

const ReviewFindingSchema = z.object({
    file: z.string().min(1),
    line: z.number().int().positive().nullish(),
    severity: z.nativeEnum(FindingSeverity).default(FindingSeverity.Must),
    text: z.string().min(1),
    source: z.string().default('review'),
})

export const ReviewFileSchema = z.object({
    title: z.string().min(1),
    findings: z.array(ReviewFindingSchema).default([]),
})

export type ReviewFile = z.infer<typeof ReviewFileSchema>
