import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

export function packageRoot(from: string = __dirname): string {
    let folder = from
    while (!existsSync(join(folder, 'package.json')) || !existsSync(join(folder, 'plugin'))) {
        if (dirname(folder) === folder) throw new Error('Could not find the Code Shark package folder')
        folder = dirname(folder)
    }
    return folder
}
