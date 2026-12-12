import { OceanMapService } from '@/src/features/oceanMap/oceanMap.service'
import { SessionsService } from '@/src/features/sessions/sessions.service'
import { TreasureMapsService } from '@/src/features/treasureMaps/treasureMaps.service'
import { SiteAssetsRepository } from '@/src/features/site/siteAssets.repository'
import { sitePage } from '@/src/features/site/sitePage.utility'
import { BROWSER_ASSET_SUFFIX, ContentType, SitePath, SiteRequest, SiteResponse, isBrowserAsset, isVendorAsset } from '@/src/features/site/site.types'

function respondWith(statusCode: number, contentType: ContentType, body: string): SiteResponse {
    return { statusCode, headers: { 'Content-Type': contentType, 'Cache-Control': 'no-store' }, body }
}

function json(value: unknown, statusCode = 200): SiteResponse {
    return respondWith(statusCode, ContentType.Json, JSON.stringify(value))
}

const NOT_FOUND = respondWith(404, ContentType.Text, 'Not found')

export class CodeSharkSiteService {
    constructor(
        private readonly oceanMap: OceanMapService,
        private readonly sessions: SessionsService,
        private readonly treasureMaps: TreasureMapsService,
        private readonly assets: SiteAssetsRepository,
    ) {}

    async respond(request: SiteRequest): Promise<SiteResponse> {
        if (request.method !== 'GET') return respondWith(405, ContentType.Text, 'Method not allowed')
        if (request.path === SitePath.Page) return respondWith(200, ContentType.Html, sitePage())
        if (request.path === SitePath.Index) return json(await this.oceanMap.getIndex(request.rebuildIndex))
        if (request.path === SitePath.Sessions) return json(await this.sessions.listSessions())
        if (request.path === SitePath.Source) return this.respondWithSource(request.sourcePath)
        if (request.path.startsWith(SitePath.AssetPrefix) && request.path.endsWith(BROWSER_ASSET_SUFFIX)) return this.respondWithAsset(request.path)
        return this.respondWithNamed(request.path)
    }

    private respondWithNamed(path: string): Promise<SiteResponse> {
        const routes: [SitePath, (name: string) => Promise<SiteResponse>][] = [
            [SitePath.SessionPrefix, (name) => this.respondWithSession(name)],
            [SitePath.MapPrefix, (name) => this.respondWithMap(name)],
            [SitePath.ReviewPrefix, (name) => this.respondWithReview(name)],
            [SitePath.VendorPrefix, (name) => this.respondWithVendor(name)],
        ]
        const route = routes.find(([prefix]) => path.startsWith(prefix))
        return route ? route[1](path.slice(route[0].length)) : Promise.resolve(NOT_FOUND)
    }

    private async respondWithSession(sessionId: string): Promise<SiteResponse> {
        const events = await this.sessions.getSessionEvents(decodeURIComponent(sessionId))
        return events.length ? json(events) : NOT_FOUND
    }

    private async respondWithSource(path: string | null): Promise<SiteResponse> {
        if (!path) return json({ error: 'Say which file with ?path=' }, 400)
        const source = await this.oceanMap.getSourceFile(path)
        return source ? json(source) : json({ error: `${path} is not a source file in the ocean` }, 404)
    }

    private async respondWithMap(name: string): Promise<SiteResponse> {
        const result = await this.treasureMaps.getMap(decodeURIComponent(name))
        if (result.ok) return json(result.map)
        return json({ error: result.detail }, result.reason === 'missing' ? 404 : 422)
    }

    private async respondWithReview(name: string): Promise<SiteResponse> {
        const result = await this.treasureMaps.getReview(decodeURIComponent(name))
        if (result.ok) return json(result.review)
        return json({ error: result.detail }, result.reason === 'missing' ? 404 : 422)
    }

    private async respondWithVendor(name: string): Promise<SiteResponse> {
        if (!isVendorAsset(name)) return NOT_FOUND
        return respondWith(200, ContentType.JavaScript, await this.assets.readVendorAsset(name))
    }

    private async respondWithAsset(path: string): Promise<SiteResponse> {
        const name = path.slice(SitePath.AssetPrefix.length, -BROWSER_ASSET_SUFFIX.length)
        if (!isBrowserAsset(name)) return NOT_FOUND
        return respondWith(200, ContentType.JavaScript, await this.assets.readBrowserAsset(name))
    }
}
