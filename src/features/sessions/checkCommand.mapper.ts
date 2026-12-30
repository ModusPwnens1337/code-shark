import { bashOutput } from '@/src/features/sessions/bashOutput.mapper'
import { bashCommand, folderBefore } from '@/src/features/sessions/bashCommand.mapper'
import { HookPayload } from '@/src/features/sessions/hookPayload.schema'
import { PathContext } from '@/src/features/sessions/sessions.types'
import { toTarget } from '@/src/features/sessions/sharkTarget.mapper'
import { CHECK_PASSED, CheckLabel } from '@/src/features/treasureMaps/treasureMaps.types'

const COMMAND_START = /(?:^|[;&|(])[ \t]*/.source
const NPX = /npx\s+(?:-y\s+)?(?:@dmriley11\/)?/.source
const INSTALL_FOLDER = /[^\s;&|('"]*\//.source
const SLUG = /(?<quote>['"]?)(?<slug>[\w-]+)\k<quote>(?![\w-])/.source
const CHECK_COMMAND = new RegExp(`${COMMAND_START}(?:${NPX}|${INSTALL_FOLDER})?codeshark\\s+check\\s+${SLUG}`, 'gm')

export type CheckedNames = { mapName: string | null; reviewName: string | null }

function lastPassed(label: CheckLabel, names: string[], lines: string[]): string | null {
    return names.filter((name) => lines.some((line) => line.startsWith(`${label} ${name} ${CHECK_PASSED}`))).at(-1) ?? null
}

function namesCheckedHere(command: string, context: PathContext): string[] {
    return [...command.matchAll(CHECK_COMMAND)]
        .filter((match) => !toTarget(folderBefore(command, match.index, context.cwd), context).outside)
        .flatMap((match) => match.groups?.slug ?? [])
}

export function checkedNames(payload: HookPayload, context: PathContext): CheckedNames {
    const command = bashCommand(payload)
    if (command === null) return { mapName: null, reviewName: null }
    const names = namesCheckedHere(command, context)
    const lines = bashOutput(payload).split('\n')
    return { mapName: lastPassed(CheckLabel.Map, names, lines), reviewName: lastPassed(CheckLabel.Review, names, lines) }
}
