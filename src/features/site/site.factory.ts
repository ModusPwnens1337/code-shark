import { createOceanMapService } from '@/src/features/oceanMap/oceanMap.factory'
import { createSessionsService } from '@/src/features/sessions/sessions.factory'
import { createTreasureMapsService } from '@/src/features/treasureMaps/treasureMaps.factory'
import { CodeSharkSiteService } from '@/src/features/site/codeSharkSite.service'
import { SiteAssetsDataSource } from '@/src/features/site/siteAssets.dataSource'

export function createCodeSharkSiteService(): CodeSharkSiteService {
    return new CodeSharkSiteService(createOceanMapService(), createSessionsService(), createTreasureMapsService(), new SiteAssetsDataSource())
}
