import { bashCommand, commandTargets, folderBefore, isSearchCommand } from '@/src/features/sessions/bashCommand.mapper'
import { HookPayload } from '@/src/features/sessions/hookPayload.schema'
import { HookEventName } from '@/src/features/sessions/sessions.types'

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

describe('bashCommand', () => {
    const payload: HookPayload = { session_id: 's1', hook_event_name: HookEventName.PreToolUse, ts: 1, tool_name: 'Bash', tool_input: { command: 'ls src' } }

    test('reads the command of a Bash call', () => {
        expect(bashCommand(payload)).toBe('ls src')
    })

    test('is null for another tool or an input with no command', () => {
        expect(bashCommand({ ...payload, tool_name: 'mcp__shell__run' })).toBeNull()
        expect(bashCommand({ ...payload, tool_input: {} })).toBeNull()
    })
})

describe('folderBefore', () => {
    test.each([
        ['no cd', 'RUN', BASE],
        ['an absolute cd', 'cd /other && RUN', '/other'],
        ['a quoted cd with a space', 'cd "/my shop" && RUN', '/my shop'],
        ['an escaped space', 'cd /my\\ shop && RUN', '/my shop'],
        ['a redirect after the cd', 'cd /other 2>/dev/null && RUN', '/other'],
        ['the last of two cds', `cd /other; ls; cd ${BASE} && RUN`, BASE],
        ['a relative cd after an absolute one', 'cd /other\ncd shop\nRUN', '/other/shop'],
        ['an open subshell', '(cd /other && RUN)', '/other'],
        ['a closed subshell', '(cd /other && ls); RUN', BASE],
        ['a cd inside a heredoc', "cat > notes.md <<'EOF'\ncd /other\nEOF\nRUN", BASE],
        ['a relative cd, already in the session folder', 'cd .. && RUN', BASE],
        ['a home folder', 'cd ~/other && RUN', BASE],
        ['a variable', 'cd "$OTHER" && RUN', BASE],
        ['a cd after it', 'RUN; cd /other', BASE],
    ])('follows %s', (_, command, folder) => {
        expect(folderBefore(command, command.indexOf('RUN'), BASE)).toBe(folder)
    })

    test('leaves Git Bash drive paths alone on Windows', () => {
        expect(folderBefore('cd /c/petshop && RUN', 17, 'C:\\petshop')).toBe('C:\\petshop')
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
