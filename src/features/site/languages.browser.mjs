export const OTHER_COLOR = '#9fd8ff'

export const LANGUAGES = [
    { name: 'PHP', color: '#c39bff', extensions: ['php'] },
    { name: 'TypeScript', color: '#ff9466', extensions: ['ts', 'tsx'] },
    { name: 'JavaScript', color: '#ffd166', extensions: ['js', 'mjs', 'cjs', 'jsx'] },
    { name: 'Vue', color: '#4fe0a4', extensions: ['vue'] },
    { name: 'Swift', color: '#ff6b6b', extensions: ['swift'] },
    { name: 'Objective-C', color: '#8fb8ff', extensions: ['m', 'mm', 'h'] },
    { name: 'Kotlin', color: '#ff8fd1', extensions: ['kt', 'kts'] },
    { name: 'Java', color: '#d9a066', extensions: ['java'] },
    { name: 'C#', color: '#a3e05a', extensions: ['cs'] },
    { name: 'Python', color: '#6fd3ff', extensions: ['py'] },
    { name: 'Go', color: '#7ff0e0', extensions: ['go'] },
    { name: 'Ruby', color: '#e0457b', extensions: ['rb'] },
    { name: 'Rust', color: '#c8805a', extensions: ['rs'] },
]

const BY_EXTENSION = new Map(LANGUAGES.flatMap((language) => language.extensions.map((extension) => [extension, language])))

export function languageOfFile(name) {
    return BY_EXTENSION.get(name.split('.').pop()) ?? null
}

export function colorForFile(name) {
    return languageOfFile(name)?.color ?? OTHER_COLOR
}

function countFiles(node, counts) {
    if (node.c) node.c.forEach((child) => countFiles(child, counts))
    else {
        const language = languageOfFile(node.n)
        if (language) counts.set(language, (counts.get(language) ?? 0) + 1)
    }
    return counts
}

export function languagesInIndex(index) {
    return [...countFiles(index.tree, new Map())].sort((a, b) => b[1] - a[1]).map(([language]) => language)
}

const FISH = '<svg class="fish" viewBox="0 0 16 10" aria-hidden="true"><path d="M3 5 C5.5 0.5 11.5 0.5 15 5 C11.5 9.5 5.5 9.5 3 5 Z"/><path d="M3.6 5 L0 1.2 L0.9 5 L0 8.8 Z"/><circle cx="12" cy="4.3" r="0.9" fill="#04121f"/></svg>'

export function fillLanguageLegend(list, index) {
    list.replaceChildren(
        ...languagesInIndex(index).map((language) => {
            const item = document.createElement('li')
            item.innerHTML = FISH
            item.firstChild.style.fill = language.color
            item.append(language.name)
            return item
        }),
    )
}
