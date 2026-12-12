import { z } from 'zod'
import { OceanNode, SymbolKind } from '@/src/features/oceanMap/oceanMap.types'

const OceanSymbolSchema = z.union([z.tuple([z.string(), z.nativeEnum(SymbolKind), z.number().int()]), z.tuple([z.string(), z.nativeEnum(SymbolKind), z.number().int(), z.number().int()])])

const OceanFileSchema = z.object({ n: z.string(), l: z.number().int(), s: z.array(OceanSymbolSchema) })

const OceanNodeSchema: z.ZodType<OceanNode> = z.lazy(() => z.union([z.object({ n: z.string(), c: z.array(OceanNodeSchema) }), OceanFileSchema]))

export const OceanIndexSchema = z.object({
    base: z.string(),
    roots: z.array(z.string()),
    generatedAt: z.string(),
    files: z.number().int(),
    symbols: z.number().int(),
    ms: z.number(),
    tree: z.object({ n: z.string(), c: z.array(OceanNodeSchema) }),
})
