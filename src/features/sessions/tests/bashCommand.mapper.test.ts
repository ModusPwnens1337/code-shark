import { commandTargets, isSearchCommand } from '@/src/features/sessions/bashCommand.mapper'

const BASE = '/home/dev/petshop'
const CONTEXT = { baseDir: BASE, cwd: BASE }

function paths(command: string, cwd = BASE): string[] {
    return commandTargets(command, { baseDir: BASE, cwd }).map((target) => (target.outside ? `outside:${target.path}` : target.path))
}

describe('commandTargets', () => {
    test('finds the folder a grep searches', () => {
        expect(paths('grep -rn "function pet_get" web/app/controllers/api')).toEqual(['web/app/controllers/api'])
    })

    test('finds the files a command reads', () => {
        expect(paths("sed -n '60,90p' web/app/models/Staff_model.php web/ui/src/pages/pets/petProfile/PetProfile.vue")).toEqual([
            'web/app/models/Staff_model.php',
            'web/ui/src/pages/pets/petProfile/PetProfile.vue',
        ])
    })

    test('resolves paths after a leading cd', () => {
        expect(paths('cd web && grep -rn "pet" app/controllers | head -20')).toEqual(['web/app/controllers'])
    })

    test('uses the folder from a leading cd when nothing else names a path', () => {
        expect(paths('cd code-shark && npm run validate 2>&1 | tail -5')).toEqual(['code-shark'])
    })

    test('resolves paths against the session folder', () => {
        expect(paths('cat src/index.ts', `${BASE}/backend`)).toEqual(['backend/src/index.ts'])
    })

    test('keeps absolute paths inside the sandbox and skips those outside it', () => {
        expect(paths(`ls ${BASE}/web/ui/src/pages /tmp/scratch 2>/dev/null`)).toEqual(['web/ui/src/pages'])
    })

    test.each([
        ['globs', 'npx prettier --write "src/**/*.{ts,mjs}"'],
        ['sed expressions', "sed -i 's/foo/bar/g' notes"],
        ['urls', 'curl -s http://localhost:7777/api/index'],
        ['flags', 'git log --oneline -5'],
        ['plain words', 'npm run validate'],
    ])('ignores %s', (_, command) => {
        expect(commandTargets(command, CONTEXT)).toEqual([])
    })

    test('names at most five targets', () => {
        expect(paths('ls web/a web/b web/c web/d web/e web/f web/g')).toHaveLength(5)
    })
})

describe('isSearchCommand', () => {
    test.each([
        ['grep -rn pet web/app', true],
        ['cd web && grep -rn pet app', true],
        ['rg pet web', true],
        ['find web/ui/src -name "*.vue"', true],
        ['git -C web grep -n pet_get', true],
        ['git grep pet', true],
        ['sed -n 1,20p web/index.php', false],
        ['npm run validate', false],
    ])('%s is a search: %s', (command, expected) => {
        expect(isSearchCommand(command)).toBe(expected)
    })
})
