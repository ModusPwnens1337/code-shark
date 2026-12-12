import { join } from 'node:path'
import { OceanMapDataSource } from '@/src/features/oceanMap/oceanMap.dataSource'
import { OceanMapService } from '@/src/features/oceanMap/oceanMap.service'
import { codeSharkEnvironment } from '@/src/utility/environment.utility'

export function createOceanMapService(): OceanMapService {
    const { dataDir, baseDir, roots, skip } = codeSharkEnvironment()
    return new OceanMapService(OceanMapDataSource.getInstance(baseDir, join(dataDir, 'index.json')), { baseDir, roots, skip })
}
