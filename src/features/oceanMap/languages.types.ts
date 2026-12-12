import { SymbolKind } from '@/src/features/oceanMap/oceanMap.types'

export type SymbolPattern = [SymbolKind, RegExp]

export type Language = {
    extensions: string[]
    patterns: SymbolPattern[]
    indentedFunctionIsMethod?: boolean
}

const JVM_MODIFIERS = '(?:(?:public|private|protected|internal|static|final|abstract|sealed|open|data|inner|override|synchronized|native|default|virtual|async|partial|extern|unsafe|new|readonly)\\s+)'

const C_STYLE_METHOD = new RegExp(`^\\s+${JVM_MODIFIERS}+[\\w<>\\[\\],.?]+\\s+(\\w+)\\s*\\([^;]*$`)

export const LANGUAGES: Record<string, Language> = {
    php: {
        extensions: ['.php'],
        patterns: [
            [SymbolKind.Class, /^\s*(?:abstract\s+|final\s+|readonly\s+)*(?:class|interface|trait|enum)\s+(\w+)/],
            [SymbolKind.Function, /^\s*(?:(?:public|private|protected|static|abstract|final)\s+)*function\s+&?(\w+)\s*\(/],
        ],
    },
    script: {
        extensions: ['.ts', '.js', '.mjs', '.cjs', '.tsx', '.jsx'],
        patterns: [
            [SymbolKind.Class, /^\s*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+(\w+)/],
            [SymbolKind.Function, /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*(\w+)/],
            [SymbolKind.Function, /^\s*(?:export\s+)?const\s+(\w+)\s*(?::\s*[^=]+)?=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*(?::\s*[^=]+)?=>|\w+\s*=>|\($)/],
            [SymbolKind.Method, /^\s{2,}(?:async\s+)?(?:static\s+)?(?:(?:public|private|protected|readonly)\s+)?(\w+)\s*\([^)]*\)\s*(?::\s*[^{]+)?\{\s*$/],
        ],
    },
    swift: {
        extensions: ['.swift'],
        indentedFunctionIsMethod: true,
        patterns: [
            [SymbolKind.Class, /^\s*(?:@\w+\s+)*(?:(?:public|private|fileprivate|internal|open|final)\s+)*(?:class|struct|enum|protocol|extension|actor)\s+(\w+)/],
            [SymbolKind.Function, /^\s*(?:@\w+\s+)*(?:(?:public|private|fileprivate|internal|open|final|static|class|override|mutating)\s+)*func\s+(\w+)/],
        ],
    },
    objectiveC: {
        extensions: ['.m', '.mm', '.h'],
        patterns: [
            [SymbolKind.Class, /^@(?:interface|implementation|protocol)\s+(\w+)/],
            [SymbolKind.Method, /^[-+]\s*\([^)]*\)\s*(\w+)/],
        ],
    },
    kotlin: {
        extensions: ['.kt', '.kts'],
        indentedFunctionIsMethod: true,
        patterns: [
            [SymbolKind.Class, new RegExp(`^\\s*${JVM_MODIFIERS}*(?:enum\\s+|annotation\\s+|value\\s+)?(?:class|interface|object)\\s+(\\w+)`)],
            [SymbolKind.Function, new RegExp(`^\\s*${JVM_MODIFIERS}*(?:suspend\\s+|inline\\s+|operator\\s+)*fun\\s+(?:<[^>]+>\\s*)?(?:[\\w.]+\\.)?(\\w+)\\s*\\(`)],
        ],
    },
    java: {
        extensions: ['.java'],
        patterns: [
            [SymbolKind.Class, new RegExp(`^\\s*${JVM_MODIFIERS}*(?:class|interface|enum|record|@interface)\\s+(\\w+)`)],
            [SymbolKind.Method, C_STYLE_METHOD],
        ],
    },
    csharp: {
        extensions: ['.cs'],
        patterns: [
            [SymbolKind.Class, new RegExp(`^\\s*${JVM_MODIFIERS}*(?:class|interface|struct|record|enum)\\s+(\\w+)`)],
            [SymbolKind.Method, C_STYLE_METHOD],
        ],
    },
    python: {
        extensions: ['.py'],
        indentedFunctionIsMethod: true,
        patterns: [
            [SymbolKind.Class, /^\s*class\s+(\w+)/],
            [SymbolKind.Function, /^\s*(?:async\s+)?def\s+(\w+)/],
        ],
    },
    go: {
        extensions: ['.go'],
        patterns: [
            [SymbolKind.Class, /^type\s+(\w+)\s+(?:struct|interface)\b/],
            [SymbolKind.Method, /^func\s+\([^)]*\)\s*(\w+)/],
            [SymbolKind.Function, /^func\s+(\w+)/],
        ],
    },
    ruby: {
        extensions: ['.rb'],
        indentedFunctionIsMethod: true,
        patterns: [
            [SymbolKind.Class, /^\s*(?:class|module)\s+([A-Z]\w*)/],
            [SymbolKind.Function, /^\s*def\s+(?:self\.)?(\w+[?!=]?)/],
        ],
    },
    rust: {
        extensions: ['.rs'],
        indentedFunctionIsMethod: true,
        patterns: [
            [SymbolKind.Class, /^\s*(?:pub(?:\([^)]*\))?\s+)?(?:struct|enum|trait|union)\s+(\w+)/],
            [SymbolKind.Class, /^\s*impl(?:<[^>]*>)?\s+(?:[\w:<>, ]+\s+for\s+)?(\w+)/],
            [SymbolKind.Function, /^\s*(?:pub(?:\([^)]*\))?\s+)?(?:const\s+)?(?:async\s+)?(?:unsafe\s+)?(?:extern\s+"[^"]*"\s+)?fn\s+(\w+)/],
        ],
    },
}

export const VUE_EXTENSION = '.vue'

export function languageFor(extension: string): Language | null {
    return Object.values(LANGUAGES).find((language) => language.extensions.includes(extension)) ?? null
}

export const SOURCE_EXTENSIONS = [...Object.values(LANGUAGES).flatMap((language) => language.extensions), VUE_EXTENSION]
