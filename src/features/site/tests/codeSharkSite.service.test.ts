import { OceanMapService } from '@/src/features/oceanMap/oceanMap.service'
import { MockOceanMapRepository } from '@/src/features/oceanMap/tests/oceanMap.repository.mock'
import { CodeSharkSiteService } from '@/src/features/site/codeSharkSite.service'
import { SiteAssetsDataSource } from '@/src/features/site/siteAssets.dataSource'
import { BROWSER_ASSETS, ContentType, VENDOR_ASSETS, VendorAsset } from '@/src/features/site/site.types'
import { MockSiteAssetsRepository } from '@/src/features/site/tests/siteAssets.repository.mock'
import { SessionsService } from '@/src/features/sessions/sessions.service'
import { MockSessionsRepository } from '@/src/features/sessions/tests/sessions.repository.mock'
import { TreasureMapsService } from '@/src/features/treasureMaps/treasureMaps.service'
import { MockTreasureMapsRepository } from '@/src/features/treasureMaps/tests/treasureMaps.repository.mock'

function createService(): CodeSharkSiteService {
    const oceanMap = new OceanMapService(new MockOceanMapRepository({ 'web/index.php': '<?php' }), { baseDir: '/sandbox', roots: ['web'], skip: [] })
    const sessionsRepository = new MockSessionsRepository()
    sessionsRepository.append(
        'dive-1',
        `${JSON.stringify({ session_id: 'dive-1', hook_event_name: 'UserPromptSubmit', ts: 5, prompt: 'Find the profile page' })}\n`,
    )
    const treasureMaps = new TreasureMapsService(
        new MockTreasureMapsRepository({ profile: JSON.stringify({ title: 'Profile', change: [{ file: 'web/index.php', why: 'Menu' }] }), broken: '{' }),
        '/sandbox',
    )
    return new CodeSharkSiteService(oceanMap, new SessionsService(sessionsRepository, '/sandbox'), treasureMaps, new MockSiteAssetsRepository())
}

function get(path: string, sourcePath: string | null = null) {
    return createService().respond({ method: 'GET', path, rebuildIndex: false, sourcePath })
}

describe('CodeSharkSiteService', () => {
    test('serves the page with its libraries from this server, not a CDN', async () => {
        const response = await get('/')

        expect(response.statusCode).toBe(200)
        expect(response.headers['Content-Type']).toBe(ContentType.Html)
        expect(response.body).toContain('src="/assets/vendor/d3-hierarchy.min.js"')
        expect(response.body).toContain('src="/assets/main.browser.mjs"')
        expect(response.body).not.toMatch(/src="https?:/)
    })

    test('serves a bundled library', async () => {
        const response = await get('/assets/vendor/highlight.min.js')

        expect(response).toMatchObject({ statusCode: 200, body: 'highlight.min.js library' })
    })

    test.each(['/assets/vendor/lodash.js', '/assets/vendor/../../package.json', '/assets/vendor/toString'])('refuses the library %s', async (path) => {
        expect((await get(path)).statusCode).toBe(404)
    })

    test.each(Object.keys(VENDOR_ASSETS) as VendorAsset[])('ships the library %s', async (name) => {
        await expect(new SiteAssetsDataSource().readVendorAsset(name)).resolves.toMatch(/\S/)
    })

    test('serves the ocean index as JSON', async () => {
        const response = await get('/api/index')

        expect(response.headers['Content-Type']).toBe(ContentType.Json)
        expect(JSON.parse(response.body)).toMatchObject({ files: 1, tree: { n: 'ocean' } })
    })

    test('lists the recorded dives', async () => {
        const response = await get('/api/sessions')

        expect(JSON.parse(response.body)).toEqual([expect.objectContaining({ sessionId: 'dive-1', title: 'New task: Find the profile page' })])
    })

    test('serves a dive for replay', async () => {
        const response = await get('/api/sessions/dive-1')

        expect(JSON.parse(response.body)).toEqual([expect.objectContaining({ sessionId: 'dive-1', kind: 'prompt' })])
    })

    test('refuses a dive that was never recorded', async () => {
        expect((await get('/api/sessions/nope')).statusCode).toBe(404)
    })

    test('serves the source of a file in the ocean', async () => {
        const response = await get('/api/source', 'web/index.php')

        expect(response.statusCode).toBe(200)
        expect(JSON.parse(response.body)).toEqual({ path: 'web/index.php', lines: 1, text: '<?php' })
    })

    test.each([
        [null, 400],
        ['web/.env', 404],
    ])('refuses a source request for %s', async (sourcePath, statusCode) => {
        expect((await get('/api/source', sourcePath)).statusCode).toBe(statusCode)
    })

    test('serves a treasure map', async () => {
        const response = await get('/api/maps/profile')

        expect(JSON.parse(response.body)).toMatchObject({ name: 'profile', title: 'Profile', change: [{ file: 'web/index.php', why: 'Menu' }] })
    })

    test.each([
        ['missing', '/api/maps/nope', 404],
        ['invalid', '/api/maps/broken', 422],
    ])('explains a %s map', async (_, path, statusCode) => {
        const response = await get(path)

        expect(response.statusCode).toBe(statusCode)
        expect(JSON.parse(response.body)).toEqual({ error: expect.any(String) })
    })

    test('serves each listed browser module as JavaScript', async () => {
        const response = await get('/assets/shark.browser.mjs')

        expect(response.statusCode).toBe(200)
        expect(response.headers['Content-Type']).toBe(ContentType.JavaScript)
        expect(response.body).toBe('shark source')
    })

    test.each(['/assets/../site.factory.browser.mjs', '/assets/secrets.browser.mjs', '/assets/main.ts', '/index.json', '/nope'])('refuses %s', async (path) => {
        expect((await get(path)).statusCode).toBe(404)
    })

    test('refuses anything but GET', async () => {
        const response = await createService().respond({ method: 'POST', path: '/', rebuildIndex: false, sourcePath: null })

        expect(response.statusCode).toBe(405)
    })

    test.each(BROWSER_ASSETS)('ships a browser module for %s', async (name) => {
        await expect(new SiteAssetsDataSource().readBrowserAsset(name)).resolves.toMatch(/\S/)
    })
})
