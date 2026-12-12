import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { toProjectConfig } from '@/src/features/project/project.mapper'
import { findProjectRoot } from '@/src/features/project/projectRoot.mapper'
import { CONFIG_FILE, ProjectConfig } from '@/src/features/project/project.types'

let cached: ProjectConfig | null = null

function readConfigFile(baseDir: string): string | null {
    const path = join(baseDir, CONFIG_FILE)
    return existsSync(path) ? readFileSync(path, 'utf8') : null
}

export function codeSharkEnvironment(): ProjectConfig {
    if (cached) return cached
    const baseDir = process.env.CODE_SHARK_BASE ? resolve(process.env.CODE_SHARK_BASE) : findProjectRoot(process.env.INIT_CWD ?? process.cwd(), existsSync)
    cached = toProjectConfig(baseDir, readConfigFile(baseDir), process.env.PORT)
    return cached
}

export function resetEnvironment(): void {
    cached = null
}
