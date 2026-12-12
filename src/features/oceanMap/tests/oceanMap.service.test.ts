import { OceanMapService } from '@/src/features/oceanMap/oceanMap.service'
import { MAX_SOURCE_BYTES, SymbolKind } from '@/src/features/oceanMap/oceanMap.types'
import { MockOceanMapRepository } from '@/src/features/oceanMap/tests/oceanMap.repository.mock'

const CONFIG = { baseDir: '/sandbox', roots: ['web', 'backend'], skip: ['web/system'] }

describe('OceanMapService', () => {
    test('builds a tree of the source files under each root', async () => {
        const repository = new MockOceanMapRepository({
            'web/app/models/Pets_model.php': '<?php\nclass Pets_model\n{\n}',
            'web/app/models/Owners_model.php': '<?php',
            'backend/src/features/profile/profile.service.ts': 'export class ProfileService {\n}',
        })

        const index = await new OceanMapService(repository, CONFIG).buildIndex()

        expect(index).toMatchObject({ base: '/sandbox', roots: ['web', 'backend'], files: 3, symbols: 2 })
        expect(index.tree).toEqual({
            n: 'ocean',
            c: [
                {
                    n: 'web',
                    c: [
                        {
                            n: 'app/models',
                            c: [
                                { n: 'Owners_model.php', l: 1, s: [] },
                                { n: 'Pets_model.php', l: 4, s: [['Pets_model', SymbolKind.Class, 2]] },
                            ],
                        },
                    ],
                },
                { n: 'backend', c: [{ n: 'src/features/profile', c: [{ n: 'profile.service.ts', l: 2, s: [['ProfileService', SymbolKind.Class, 1]] }] }] },
            ],
        })
    })

    test('skips dependencies, builds, framework code, hidden files and non-source files', async () => {
        const repository = new MockOceanMapRepository({
            'web/node_modules/lib/index.js': 'function a() {}',
            'web/vue/dist/app.js': 'function a() {}',
            'web/system/core/Framework.php': '<?php',
            'web/.eslintrc.js': 'module.exports = {}',
            'web/assets/javascripts/jquery.min.js': '!function(){}',
            'web/types/global.d.ts': 'declare const x: number',
            'web/README.md': '# Web',
            'web/index.php': '<?php',
        })

        const index = await new OceanMapService(repository, CONFIG).buildIndex()

        expect(index.tree.c).toEqual([{ n: 'web', c: [{ n: 'index.php', l: 1, s: [] }] }])
    })

    test('skips files over the size limit', async () => {
        const repository = new MockOceanMapRepository({ 'web/huge.js': 'x', 'web/small.js': 'y' }, { 'web/huge.js': MAX_SOURCE_BYTES + 1 })

        const index = await new OceanMapService(repository, CONFIG).buildIndex()

        expect(index.files).toBe(1)
    })

    test('saves a built index and returns it on the next request without rebuilding', async () => {
        const repository = new MockOceanMapRepository({ 'web/index.php': '<?php' })
        const service = new OceanMapService(repository, CONFIG)

        const first = await service.getIndex()
        const second = await service.getIndex()

        expect(repository.savedIndex).toBe(first)
        expect(second).toBe(first)
    })

    test('reads the source of a file the ocean would map, including one created since the last index', async () => {
        const repository = new MockOceanMapRepository({ 'web/ui/src/pages/petProfile/PetProfile.vue': '<template>\n</template>' })

        const source = await new OceanMapService(repository, CONFIG).getSourceFile('web/ui/src/pages/petProfile/PetProfile.vue')

        expect(source).toEqual({ path: 'web/ui/src/pages/petProfile/PetProfile.vue', lines: 2, text: '<template>\n</template>' })
    })

    test.each([
        ['outside the roots', 'plans/code-shark.md'],
        ['a climb out of the sandbox', 'web/../../etc/passwd'],
        ['a hidden file', 'web/.env'],
        ['a hidden folder', 'web/.git/config.js'],
        ['a dependency', 'backend/node_modules/zod/index.js'],
        ['skipped framework code', 'web/system/core/Framework.php'],
        ['a file that is not source', 'web/composer.json'],
        ['a minified file', 'web/assets/javascripts/jquery.min.js'],
        ['a missing file', 'web/nowhere.php'],
        ['a bare root', 'web'],
    ])('refuses to read %s', async (_, path) => {
        const repository = new MockOceanMapRepository({
            'plans/code-shark.md': 'x',
            'web/.env': 'SECRET=1',
            'web/.git/config.js': 'x',
            'backend/node_modules/zod/index.js': 'x',
            'web/system/core/Framework.php': 'x',
            'web/composer.json': '{}',
            'web/assets/javascripts/jquery.min.js': 'x',
        })

        expect(await new OceanMapService(repository, CONFIG).getSourceFile(path)).toBeNull()
    })

    test('refuses a file over the size limit', async () => {
        const repository = new MockOceanMapRepository({ 'web/huge.php': 'x' }, { 'web/huge.php': MAX_SOURCE_BYTES + 1 })

        expect(await new OceanMapService(repository, CONFIG).getSourceFile('web/huge.php')).toBeNull()
    })

    test('rebuilds when asked even with a saved index', async () => {
        const repository = new MockOceanMapRepository({ 'web/index.php': '<?php' })
        const service = new OceanMapService(repository, CONFIG)
        const first = await service.getIndex()

        const rebuilt = await service.getIndex(true)

        expect(rebuilt).not.toBe(first)
        expect(repository.savedIndex).toBe(rebuilt)
    })

    describe('with the whole project as the root', () => {
        const WHOLE = { baseDir: '/petshop', roots: ['.'], skip: [] }

        test('puts the top-level folders and files straight into the ocean', async () => {
            const repository = new MockOceanMapRepository({ 'src/orders/orders.service.ts': 'x', 'index.ts': 'x', '.codeshark/maps/a.json': '{}' })

            const index = await new OceanMapService(repository, WHOLE).buildIndex()

            expect(index.tree.c.map((node) => node.n)).toEqual(['index.ts', 'src'])
        })

        test('leaves out files git ignores', async () => {
            const repository = new MockOceanMapRepository({ 'src/app.ts': 'x', 'out/app.js': 'x', 'src/generated/api.ts': 'x' }, {}, ['src/app.ts'])

            const index = await new OceanMapService(repository, WHOLE).buildIndex()

            expect(index.tree).toEqual({ n: 'ocean', c: [{ n: 'src', c: [{ n: 'app.ts', l: 1, s: [] }] }] })
        })

        test('maps a nested repo the parent repo ignores, following its own ignore rules', async () => {
            const repository = new MockOceanMapRepository(
                { 'scripts/setup.ts': 'x', 'web/app.php': 'x', 'web/cache/compiled.php': 'x', 'web/lib/util.ts': 'x' },
                {},
                ['scripts/setup.ts'],
                { web: ['web/app.php', 'web/lib/util.ts'] },
            )

            const index = await new OceanMapService(repository, WHOLE).buildIndex()

            expect(index.tree.c).toEqual([
                { n: 'scripts', c: [{ n: 'setup.ts', l: 1, s: [] }] },
                { n: 'web', c: [{ n: 'app.php', l: 1, s: [] }, { n: 'lib', c: [{ n: 'util.ts', l: 1, s: [] }] }] },
            ])
        })

        test('surveys the top-level folders that hold code, counting nested repos the parent ignores', async () => {
            const repository = new MockOceanMapRepository(
                { 'scripts/setup.ts': 'x', 'plans/a.md': 'x', 'node_modules/x/i.js': 'x', 'web/app.php': 'x', 'web/lib/util.ts': 'x', 'out/app.js': 'x' },
                {},
                ['scripts/setup.ts', 'plans/a.md'],
                { web: ['web/app.php', 'web/lib/util.ts'] },
            )

            expect(await new OceanMapService(repository, WHOLE).surveyFolders()).toEqual([
                { name: 'scripts', isRepo: false, sourceFiles: 1 },
                { name: 'web', isRepo: true, sourceFiles: 2 },
            ])
        })

        test('serves any source file in the project but never hidden ones', async () => {
            const repository = new MockOceanMapRepository({ 'app.ts': 'x', '.codeshark/hook.ts': 'x' })
            const service = new OceanMapService(repository, WHOLE)

            expect(await service.getSourceFile('app.ts')).toMatchObject({ path: 'app.ts' })
            expect(await service.getSourceFile('.codeshark/hook.ts')).toBeNull()
        })
    })
})
