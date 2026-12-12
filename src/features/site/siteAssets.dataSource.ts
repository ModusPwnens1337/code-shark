import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { SiteAssetsRepository } from '@/src/features/site/siteAssets.repository'
import { BROWSER_ASSET_SUFFIX, BrowserAsset, VENDOR_ASSETS, VendorAsset } from '@/src/features/site/site.types'

const BUILT_ASSETS = join(__dirname, 'assets')

function installedFile(packagePath: string): string {
    let folder = __dirname
    while (!existsSync(join(folder, 'node_modules', packagePath))) {
        if (dirname(folder) === folder) throw new Error(`${packagePath} is not installed`)
        folder = dirname(folder)
    }
    return join(folder, 'node_modules', packagePath)
}

export class SiteAssetsDataSource implements SiteAssetsRepository {
    constructor(private readonly assetDir: string = existsSync(BUILT_ASSETS) ? BUILT_ASSETS : __dirname) {}

    async readBrowserAsset(name: BrowserAsset): Promise<string> {
        return readFile(join(this.assetDir, `${name}${BROWSER_ASSET_SUFFIX}`), 'utf8')
    }

    async readVendorAsset(name: VendorAsset): Promise<string> {
        const built = join(this.assetDir, 'vendor', name)
        return readFile(existsSync(built) ? built : installedFile(VENDOR_ASSETS[name]), 'utf8')
    }
}
