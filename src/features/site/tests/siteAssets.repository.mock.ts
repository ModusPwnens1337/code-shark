import { SiteAssetsRepository } from '@/src/features/site/siteAssets.repository'
import { BrowserAsset, VendorAsset } from '@/src/features/site/site.types'

export class MockSiteAssetsRepository implements SiteAssetsRepository {
    async readBrowserAsset(name: BrowserAsset): Promise<string> {
        return `${name} source`
    }

    async readVendorAsset(name: VendorAsset): Promise<string> {
        return `${name} library`
    }
}
