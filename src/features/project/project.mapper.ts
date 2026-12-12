import { join } from 'node:path'
import { ProjectFileSchema } from '@/src/features/project/project.schema'
import { CONFIG_FILE, DATA_FOLDER, ProjectConfig } from '@/src/features/project/project.types'

export function toProjectConfig(baseDir: string, fileText: string | null, portOverride?: string): ProjectConfig {
    const parsed = ProjectFileSchema.safeParse(fileText ? JSON.parse(fileText) : {})
    if (!parsed.success) throw new Error(`${join(baseDir, CONFIG_FILE)} is not valid: ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`)
    const port = portOverride ? Number(portOverride) : parsed.data.port
    return { ...parsed.data, port, baseDir, dataDir: join(baseDir, DATA_FOLDER) }
}
