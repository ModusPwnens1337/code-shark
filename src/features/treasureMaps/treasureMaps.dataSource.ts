import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { TreasureMapsRepository } from '@/src/features/treasureMaps/treasureMaps.repository'
import { MAP_FILE_SUFFIX, MAP_NAME_PATTERN } from '@/src/features/treasureMaps/treasureMaps.types'

async function readNamed(dir: string, name: string): Promise<string | null> {
    if (!MAP_NAME_PATTERN.test(name)) return null
    try {
        return await readFile(join(dir, `${name}${MAP_FILE_SUFFIX}`), 'utf8')
    } catch {
        return null
    }
}

export class TreasureMapsDataSource implements TreasureMapsRepository {
    constructor(
        private readonly mapsDir: string,
        private readonly reviewsDir: string,
    ) {}

    readMap(name: string): Promise<string | null> {
        return readNamed(this.mapsDir, name)
    }

    readReview(name: string): Promise<string | null> {
        return readNamed(this.reviewsDir, name)
    }
}
