import { extractSymbols } from '@/src/features/oceanMap/symbols.mapper'
import { SymbolKind } from '@/src/features/oceanMap/oceanMap.types'

describe('extractSymbols', () => {
    test('finds PHP classes and functions with their line numbers', () => {
        const source = [
            '<?php',
            'class Pets_model extends Model',
            '{',
            '    public function getPet($id)',
            '    {',
            '    }',
            '    private static function &format()',
            '}',
        ].join('\n')

        expect(extractSymbols(source, '.php')).toEqual({
            lines: 8,
            symbols: [
                ['Pets_model', SymbolKind.Class, 2],
                ['getPet', SymbolKind.Function, 4],
                ['format', SymbolKind.Function, 7],
            ],
        })
    })

    test('finds TypeScript classes, functions, arrow functions and methods', () => {
        const source = [
            'export class ProfileService {',
            '    async getProfile(id: number): Promise<Profile> {',
            '    }',
            '}',
            'export async function createProfileService() {',
            'export const toProfile = (row: Row): Profile => ({',
            'const LIMIT = 10',
        ].join('\n')

        expect(extractSymbols(source, '.ts').symbols).toEqual([
            ['ProfileService', SymbolKind.Class, 1],
            ['getProfile', SymbolKind.Method, 2],
            ['createProfileService', SymbolKind.Function, 5],
            ['toProfile', SymbolKind.Function, 6],
        ])
    })

    test('skips control flow that looks like a method', () => {
        const source = ['function run() {', '    if (ready) {', '    for (const x of list) {', '    }', '}'].join('\n')

        expect(extractSymbols(source, '.js').symbols).toEqual([['run', SymbolKind.Function, 1]])
    })

    test('reads a Vue file as a template, its script symbols and one style that ends at the last closing style tag', () => {
        const source = [
            '<template>',
            '  <div>{{ name }}</div>',
            '</template>',
            '<script setup lang="ts">',
            'function save() {',
            '}',
            '</script>',
            '<style src="a.scss"></style>',
            '<style scoped>',
            '.a { color: red; }',
            '</style>',
        ].join('\n')

        expect(extractSymbols(source, '.vue').symbols).toEqual([
            ['template', SymbolKind.Template, 1],
            ['save', SymbolKind.Function, 5],
            ['style', SymbolKind.Style, 8, 11],
        ])
    })

    test('ends the style before a script that follows it', () => {
        const source = ['<template>', '</template>', '<style scoped>', '.a {}', '</style>', '<script>', 'function save() {', '}', '</script>'].join('\n')

        expect(extractSymbols(source, '.vue').symbols).toEqual([
            ['template', SymbolKind.Template, 1],
            ['style', SymbolKind.Style, 3, 5],
            ['save', SymbolKind.Function, 7],
        ])
    })

    test('ignores function-like text outside a Vue script block', () => {
        const source = ['<template>', 'function notCode() {', '</template>'].join('\n')

        expect(extractSymbols(source, '.vue').symbols).toEqual([['template', SymbolKind.Template, 1]])
    })

    const { Class, Function, Method } = SymbolKind

    test.each([
        [
            'Swift',
            '.swift',
            ['final class ProfileViewController: UIViewController {', '    override func viewDidLoad() {', '    }', '}', 'struct Pet {', '}', 'func makePet() -> Pet {'],
            [['ProfileViewController', Class, 1], ['viewDidLoad', Method, 2], ['Pet', Class, 5], ['makePet', Function, 7]],
        ],
        [
            'Objective-C',
            '.m',
            ['@implementation PetCard', '- (void)loadProfile:(NSString *)name {', '}', '+ (instancetype)shared {', '}', '@end'],
            [['PetCard', Class, 1], ['loadProfile', Method, 2], ['shared', Method, 4]],
        ],
        [
            'Kotlin',
            '.kt',
            ['data class Pet(val name: String)', 'class PetRepository {', '    suspend fun load(id: Int): Pet {', '    }', '}', 'fun String.shout() = uppercase()'],
            [['Pet', Class, 1], ['PetRepository', Class, 2], ['load', Method, 3], ['shout', Function, 6]],
        ],
        [
            'Java',
            '.java',
            ['public class PetService {', '    public List<Pet> findAll(int limit) {', '        if (limit > 0) {', '        return repository.find(limit);', '    }', '}'],
            [['PetService', Class, 1], ['findAll', Method, 2]],
        ],
        [
            'C#',
            '.cs',
            ['public sealed class PetController : Controller', '{', '    public async Task<IActionResult> Get(int id)', '    {', '        var pet = new Pet(id);', '    }', '}'],
            [['PetController', Class, 1], ['Get', Method, 3]],
        ],
        [
            'Python',
            '.py',
            ['class PetStore:', '    def adopt(self, pet):', '        pass', '', 'async def main():', '    pass'],
            [['PetStore', Class, 1], ['adopt', Method, 2], ['main', Function, 5]],
        ],
        [
            'Go',
            '.go',
            ['type Store struct {', '}', 'func (s *Store) Adopt(id int) error {', '}', 'func NewStore() *Store {', '}'],
            [['Store', Class, 1], ['Adopt', Method, 3], ['NewStore', Function, 5]],
        ],
        [
            'Ruby',
            '.rb',
            ['module Shop', '  class Pet', '    def adopted?', '    end', '    def self.find(id)', '    end', '  end', 'end'],
            [['Shop', Class, 1], ['Pet', Class, 2], ['adopted?', Method, 3], ['find', Method, 5]],
        ],
        [
            'Rust',
            '.rs',
            ['pub struct Pet {', '}', 'impl Display for Pet {', '    fn fmt(&self, f: &mut Formatter) -> Result {', '    }', '}', 'pub async fn adopt() {'],
            [['Pet', Class, 1], ['Pet', Class, 3], ['fmt', Method, 4], ['adopt', Function, 7]],
        ],
    ])('finds %s classes, functions and methods', (_, extension, lines, symbols) => {
        expect(extractSymbols(lines.join('\n'), extension).symbols).toEqual(symbols)
    })

    test('counts the lines of a file in a language it does not know, with no symbols', () => {
        expect(extractSymbols('a\nb', '.txt')).toEqual({ lines: 2, symbols: [] })
    })

    test('ignores very long lines such as minified code', () => {
        const source = `function ${'a'.repeat(500)}() {`

        expect(extractSymbols(source, '.js').symbols).toEqual([])
    })
})
