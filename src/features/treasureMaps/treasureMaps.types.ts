export type MapEntry = {
    file: string
    why: string
}

export type MapRisk = {
    text: string
    file: string | null
}

export type TreasureMap = {
    name: string
    title: string
    summary: string
    change: MapEntry[]
    create: MapEntry[]
    risks: MapRisk[]
}

export type TreasureMapResult = { ok: true; map: TreasureMap } | { ok: false; reason: 'missing' | 'invalid'; detail: string }

export const MAP_NAME_PATTERN = /^[\w-]+$/

export const MAP_FILE_SUFFIX = '.json'

export const MAPS_FOLDER = 'maps'

export enum FindingSeverity {
    Must = 'must',
    Nit = 'nit',
}

export type ReviewFinding = {
    file: string
    line: number | null
    severity: FindingSeverity
    text: string
    source: string
}

export type Review = {
    name: string
    title: string
    findings: ReviewFinding[]
}

export type ReviewResult = { ok: true; review: Review } | { ok: false; reason: 'missing' | 'invalid'; detail: string }

export const REVIEWS_FOLDER = 'reviews'

export enum CheckLabel {
    Map = 'Map',
    Review = 'Review',
}

export const CHECK_PASSED = 'is valid:'
