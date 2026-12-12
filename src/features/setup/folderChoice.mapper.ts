import { FolderSurvey } from '@/src/features/oceanMap/oceanMap.types'
import { WHOLE_PROJECT } from '@/src/features/project/project.types'

export function defaultFolders(surveys: FolderSurvey[], currentRoots: string[] | null): Set<string> {
    if (currentRoots && !currentRoots.includes(WHOLE_PROJECT)) return new Set(surveys.filter((survey) => currentRoots.includes(survey.name)).map((survey) => survey.name))
    const repos = surveys.filter((survey) => survey.isRepo)
    return new Set((repos.length ? repos : surveys).map((survey) => survey.name))
}

export function toggleFolders(surveys: FolderSurvey[], chosen: Set<string>, answer: string): Set<string> {
    const next = new Set(chosen)
    for (const token of answer.split(/[\s,]+/).filter(Boolean)) {
        const survey = surveys[Number(token) - 1] ?? surveys.find((candidate) => candidate.name === token)
        if (!survey) continue
        if (next.has(survey.name)) next.delete(survey.name)
        else next.add(survey.name)
    }
    return next
}

export function toRoots(surveys: FolderSurvey[], chosen: Set<string>): string[] {
    const hasRepos = surveys.some((survey) => survey.isRepo)
    if (!hasRepos && surveys.every((survey) => chosen.has(survey.name))) return [WHOLE_PROJECT]
    return surveys.filter((survey) => chosen.has(survey.name)).map((survey) => survey.name)
}

export function folderLines(surveys: FolderSurvey[], chosen: Set<string>): string[] {
    const width = Math.max(...surveys.map((survey) => survey.name.length))
    return surveys.map((survey, i) => {
        const box = chosen.has(survey.name) ? '[x]' : '[ ]'
        const repo = survey.isRepo ? '  (its own git repo)' : ''
        return `  ${String(i + 1).padStart(2)}. ${box} ${survey.name.padEnd(width)}  ${survey.sourceFiles.toLocaleString('en-US')} code ${survey.sourceFiles === 1 ? 'file' : 'files'}${repo}`
    })
}
