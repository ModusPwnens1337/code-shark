import { z } from 'zod'

export const CodeSharkRequestSchema = z.object({
    method: z.string(),
    path: z.string().startsWith('/'),
    query: z.object({ rebuild: z.string().optional(), path: z.string().max(1024).optional() }).passthrough(),
})

export type CodeSharkRequest = z.infer<typeof CodeSharkRequestSchema>
