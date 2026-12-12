import { createContext, runInContext } from 'node:vm'

export function loadBrowserModule<T>(source: string, exportNames: string[], globals: Record<string, unknown> = {}): T {
    const body = source
        .split('\n')
        .filter((line) => !line.startsWith('import '))
        .join('\n')
        .replace(/^export /gm, '')
    return runInContext(`${body}\n;({ ${exportNames.join(', ')} })`, createContext({ Math, Infinity, ...globals })) as T
}
