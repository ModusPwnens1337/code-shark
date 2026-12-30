import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { z } from 'zod'

const PackageFileSchema = z.object({ version: z.string() })

export function packageRoot(from: string = __dirname): string {
    let folder = from
    while (!existsSync(join(folder, 'package.json')) || !existsSync(join(folder, 'plugin'))) {
        if (dirname(folder) === folder) throw new Error('Could not find the Code Shark package folder')
        folder = dirname(folder)
    }
    return folder
}

export function packageVersion(): string {
    return PackageFileSchema.parse(JSON.parse(readFileSync(join(packageRoot(), 'package.json'), 'utf8'))).version
}
