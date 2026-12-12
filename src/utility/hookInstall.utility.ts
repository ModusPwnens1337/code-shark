import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const HOOK_FILE = 'codeshark-hook.js'

export const HOOK_COMMAND_PATH = `$HOME/.codeshark/${HOOK_FILE}`

export function installHook(packageDir: string, home: string = homedir()): string {
    const source = join(packageDir, 'dist', HOOK_FILE)
    if (!existsSync(source)) throw new Error(`${source} is missing. Run npm run bundle in ${packageDir} first.`)
    const folder = join(home, '.codeshark')
    const target = join(folder, HOOK_FILE)
    mkdirSync(folder, { recursive: true })
    if (!existsSync(target) || !readFileSync(target).equals(readFileSync(source))) copyFileSync(source, target)
    return target
}
