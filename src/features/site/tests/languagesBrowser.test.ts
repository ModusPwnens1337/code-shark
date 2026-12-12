import LANGUAGES_SCRIPT from '@/src/features/site/languages.browser.mjs'
import { loadBrowserModule } from '@/src/features/site/tests/browserModule.mock'

type Language = { name: string; color: string }

type LanguagesModule = {
    colorForFile(name: string): string
    languagesInIndex(index: unknown): Language[]
    LANGUAGES: Language[]
    OTHER_COLOR: string
}

const { colorForFile, languagesInIndex, LANGUAGES, OTHER_COLOR } = loadBrowserModule<LanguagesModule>(LANGUAGES_SCRIPT, [
    'colorForFile',
    'languagesInIndex',
    'LANGUAGES',
    'OTHER_COLOR',
])

describe('languages', () => {
    test('gives every language its own color', () => {
        expect(new Set(LANGUAGES.map((language) => language.color)).size).toBe(LANGUAGES.length)
    })

    test('colors a file by its language, and anything else the same', () => {
        expect(colorForFile('ProfileView.swift')).toBe(LANGUAGES.find((language) => language.name === 'Swift')?.color)
        expect(colorForFile('notes.txt')).toBe(OTHER_COLOR)
    })

    test('lists only the languages in the ocean, most files first', () => {
        const index = {
            tree: {
                n: 'ocean',
                c: [
                    { n: 'ios', c: [{ n: 'A.swift' }, { n: 'B.swift' }, { n: 'C.m' }] },
                    { n: 'android', c: [{ n: 'Main.kt' }, { n: 'Main.swift' }] },
                ],
            },
        }

        expect(languagesInIndex(index).map((language) => language.name)).toEqual(['Swift', 'Objective-C', 'Kotlin'])
    })
})
