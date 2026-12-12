import { join } from 'node:path'
import { TreasureMapsDataSource } from '@/src/features/treasureMaps/treasureMaps.dataSource'
import { TreasureMapsService } from '@/src/features/treasureMaps/treasureMaps.service'
import { MAPS_FOLDER, REVIEWS_FOLDER } from '@/src/features/treasureMaps/treasureMaps.types'
import { codeSharkEnvironment } from '@/src/utility/environment.utility'

export function createTreasureMapsService(): TreasureMapsService {
    const { dataDir, baseDir } = codeSharkEnvironment()
    return new TreasureMapsService(new TreasureMapsDataSource(join(dataDir, MAPS_FOLDER), join(dataDir, REVIEWS_FOLDER)), baseDir)
}
