import { AgentName } from '@/src/features/hook/hook.types'
import { SetupRepository } from '@/src/features/setup/setup.repository'
import { SetupService } from '@/src/features/setup/setup.service'

class MemoryRepository implements SetupRepository {
    constructor(readonly files: Record<string, string>) {}

    async readText(path: string): Promise<string | null> {
        return this.files[path] ?? null
    }

    async writeText(path: string, text: string): Promise<void> {
        this.files[path] = text
    }

    async remove(path: string): Promise<void> {
        delete this.files[path]
    }
}

const PATHS = { projectDir: '/work/petshop', homeDir: '/home/dev', nodePath: '/usr/bin/node', hookScript: '/opt/codeshark/dist/codeshark-hook.js', commandsDir: '/opt/codeshark/plugin/commands' }

const COMMANDS = {
    '/opt/codeshark/plugin/commands/shark-kickoff.md': 'kickoff',
    '/opt/codeshark/plugin/commands/shark-build.md': 'build',
    '/opt/codeshark/plugin/commands/shark-review.md': 'review',
}

const SETTINGS = '/work/petshop/.claude/settings.local.json'

describe('SetupService', () => {
    test('plans the hook settings and the three commands, then writes them', async () => {
        const repository = new MemoryRepository({ ...COMMANDS })
        const service = new SetupService(repository, PATHS)

        const steps = await service.planInstall([AgentName.Claude])
        await service.apply(steps)

        expect(steps.map((step) => step.summary)).toEqual([
            'Add the Code Shark hook on 7 Claude Code events in .claude/settings.local.json',
            'Add the /shark-kickoff command',
            'Add the /shark-build command',
            'Add the /shark-review command',
        ])
        expect(JSON.parse(repository.files[SETTINGS]).hooks.PreToolUse[0].hooks[0].command).toContain('codeshark-hook.js')
        expect(repository.files['/work/petshop/.claude/commands/shark-build.md']).toBe('build')
    })

    test('has nothing to do once installed', async () => {
        const repository = new MemoryRepository({ ...COMMANDS })
        const service = new SetupService(repository, PATHS)
        await service.apply(await service.planInstall([AgentName.Claude]))

        expect(await service.planInstall([AgentName.Claude])).toEqual([])
    })

    test('uninstalls the hook and only commands that are still ours', async () => {
        const repository = new MemoryRepository({ ...COMMANDS })
        const service = new SetupService(repository, PATHS)
        await service.apply(await service.planInstall([AgentName.Claude]))
        repository.files['/work/petshop/.claude/commands/shark-review.md'] = 'my own review'

        await service.apply(await service.planUninstall())

        expect(repository.files[SETTINGS]).toBe('{}\n')
        expect(repository.files['/work/petshop/.claude/commands/shark-build.md']).toBeUndefined()
        expect(repository.files['/work/petshop/.claude/commands/shark-review.md']).toBe('my own review')
    })

    test('saves the chosen folders, keeping other config', async () => {
        const repository = new MemoryRepository({ '/work/petshop/.codeshark.json': '{"skip": ["web/system"]}' })
        const service = new SetupService(repository, PATHS)

        const steps = await service.planConfig(['web', 'mobile-ios'])
        await service.apply(steps)

        expect(steps.map((step) => step.summary)).toEqual(['Map web, mobile-ios (saved in .codeshark.json)'])
        expect(JSON.parse(repository.files['/work/petshop/.codeshark.json'])).toEqual({ skip: ['web/system'], roots: ['web', 'mobile-ios'] })
        expect(await service.planConfig(['web', 'mobile-ios'])).toEqual([])
    })

    test('writes no config when the whole project is mapped and there is none yet', async () => {
        expect(await new SetupService(new MemoryRepository({}), PATHS).planConfig(['.'])).toEqual([])
    })

    test('refuses to touch settings that are not valid JSON', async () => {
        const service = new SetupService(new MemoryRepository({ [SETTINGS]: '{ broken' }), PATHS)

        await expect(service.planInstall([AgentName.Claude])).rejects.toThrow('.claude/settings.local.json is not valid JSON')
    })

    describe('GitHub Copilot and Codex', () => {
        const COPILOT = '/home/dev/.copilot/hooks/codeshark.json'
        const CODEX = '/home/dev/.codex/hooks.json'

        test('adds user-level hooks that find the project from where the agent runs', async () => {
            const repository = new MemoryRepository({ [CODEX]: JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'notify-send done' }] }] } }) })
            const service = new SetupService(repository, PATHS)

            const steps = await service.planInstall([AgentName.Copilot, AgentName.Codex])
            await service.apply(steps)

            expect(steps.map((step) => step.summary)).toEqual([
                'Add the Code Shark hook for GitHub Copilot in ~/.copilot/hooks/codeshark.json',
                'Add the Code Shark hook on 6 Codex events in ~/.codex/hooks.json',
            ])
            const copilot = JSON.parse(repository.files[COPILOT])
            expect(copilot.version).toBe(1)
            expect(copilot.hooks.PreToolUse[0].bash).toBe('"/usr/bin/node" "/opt/codeshark/dist/codeshark-hook.js" --agent copilot')
            const codex = JSON.parse(repository.files[CODEX])
            expect(codex.hooks.Stop.map((group: { hooks: { command: string }[] }) => group.hooks[0].command)).toEqual(['notify-send done', expect.stringContaining('--agent codex')])
            expect(codex.hooks.PreToolUse[0].matcher).toBe('*')
        })

        test('uninstall removes them and leaves other hooks', async () => {
            const repository = new MemoryRepository({ [CODEX]: JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'notify-send done' }] }] } }) })
            const service = new SetupService(repository, PATHS)
            await service.apply(await service.planInstall([AgentName.Copilot, AgentName.Codex]))

            await service.apply(await service.planUninstall())

            expect(repository.files[COPILOT]).toBeUndefined()
            expect(JSON.parse(repository.files[CODEX])).toEqual({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'notify-send done' }] }] } })
        })
    })
})
