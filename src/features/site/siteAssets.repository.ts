import { BrowserAsset, VendorAsset } from '@/src/features/site/site.types'

export interface SiteAssetsRepository {
    readBrowserAsset(name: BrowserAsset): Promise<string>
    readVendorAsset(name: VendorAsset): Promise<string>
}
