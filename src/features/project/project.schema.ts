import { z } from 'zod'
import { DEFAULT_PORT, WHOLE_PROJECT } from '@/src/features/project/project.types'

const RelativeFolderSchema = z
    .string()
    .min(1)
    .transform((folder) => folder.replace(/^\.\/+/, '').replace(/\/+$/, '') || WHOLE_PROJECT)
    .refine((folder) => !folder.startsWith('/') && !folder.split('/').includes('..'), 'Folders must be inside the project')

export const ProjectFileSchema = z.object({
    roots: z.array(RelativeFolderSchema).min(1).default([WHOLE_PROJECT]),
    skip: z.array(RelativeFolderSchema).default([]),
    port: z.number().int().min(1).max(65535).default(DEFAULT_PORT),
    plansFolder: RelativeFolderSchema.optional(),
    process: z.object({ kickoff: z.string().min(1).optional(), review: z.string().min(1).optional() }).optional(),
})
