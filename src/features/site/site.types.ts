export enum ContentType {
    Html = 'text/html; charset=utf-8',
    JavaScript = 'text/javascript; charset=utf-8',
    Json = 'application/json',
    Text = 'text/plain; charset=utf-8',
}

export enum SitePath {
    Page = '/',
    Index = '/api/index',
    Sessions = '/api/sessions',
    SessionPrefix = '/api/sessions/',
    MapPrefix = '/api/maps/',
    ReviewPrefix = '/api/reviews/',
    Source = '/api/source',
    AssetPrefix = '/assets/',
    VendorPrefix = '/assets/vendor/',
}

export const BROWSER_ASSETS = [
    'main',
    'camera',
    'oceanLayout',
    'oceanRenderer',
    'coralRenderer',
    'ambience',
    'shark',
    'sharkDirector',
    'seaCues',
    'seaEffects',
    'liveStream',
    'liveView',
    'replayPlayer',
    'replayView',
    'panels',
    'treasureMarks',
    'treasureRenderer',
    'treasureMapView',
    'treasurePanel',
    'reviewMarks',
    'markerKey',
    'languages',
    'codeHighlight',
    'codeViewer',
    'input',
] as const

export type BrowserAsset = (typeof BROWSER_ASSETS)[number]

export const BROWSER_ASSET_SUFFIX = '.browser.mjs'

export const VENDOR_ASSETS = {
    'd3-hierarchy.min.js': 'd3-hierarchy/dist/d3-hierarchy.min.js',
    'highlight.min.js': '@highlightjs/cdn-assets/highlight.min.js',
} as const

export type VendorAsset = keyof typeof VENDOR_ASSETS

export function isVendorAsset(name: string): name is VendorAsset {
    return Object.hasOwn(VENDOR_ASSETS, name)
}

export type SiteRequest = {
    method: string
    path: string
    rebuildIndex: boolean
    sourcePath: string | null
}

export type SiteResponse = {
    statusCode: number
    headers: Record<string, string>
    body: string
}

export function isBrowserAsset(name: string): name is BrowserAsset {
    return (BROWSER_ASSETS as readonly string[]).includes(name)
}
