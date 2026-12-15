import { build } from 'esbuild'
import { chmod, copyFile, cp, mkdir, readdir, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const dist = join(root, 'dist')
const site = join(root, 'src/features/site')
const vendor = {
    'd3-hierarchy.min.js': 'node_modules/d3-hierarchy/dist/d3-hierarchy.min.js',
    'highlight.min.js': 'node_modules/@highlightjs/cdn-assets/highlight.min.js',
}

await rm(dist, { recursive: true, force: true })
await mkdir(join(dist, 'assets/vendor'), { recursive: true })

const shared = { bundle: true, minify: true, legalComments: 'none', platform: 'node', target: 'node20', format: 'cjs', tsconfig: join(root, 'tsconfig.json'), logLevel: 'warning' }
await build({ ...shared, entryPoints: [join(root, 'src/endpoints/cli.script.ts')], outfile: join(dist, 'cli.js'), banner: { js: '#!/usr/bin/env node' } })
await build({ ...shared, entryPoints: [join(root, 'src/endpoints/hook.script.ts')], outfile: join(dist, 'codeshark-hook.js') })
await chmod(join(dist, 'cli.js'), 0o755)

for (const name of await readdir(site)) {
    if (name.endsWith('.browser.mjs')) await copyFile(join(site, name), join(dist, 'assets', name))
}
for (const [name, source] of Object.entries(vendor)) await copyFile(join(root, source), join(dist, 'assets/vendor', name))

const extension = join(root, 'extension')
await rm(join(extension, 'dist'), { recursive: true, force: true })
await rm(join(extension, 'plugin'), { recursive: true, force: true })
await cp(dist, join(extension, 'dist'), { recursive: true })
await cp(join(root, 'plugin/skills'), join(extension, 'plugin/skills'), { recursive: true })
await copyFile(join(root, 'THIRD_PARTY_NOTICES.md'), join(extension, 'THIRD_PARTY_NOTICES.md'))
await copyFile(join(root, 'LICENSE'), join(extension, 'LICENSE'))
await copyFile(join(root, 'CHANGELOG.md'), join(extension, 'CHANGELOG.md'))
await build({ ...shared, entryPoints: [join(root, 'src/extension/extension.ts')], outfile: join(extension, 'dist/extension.js'), external: ['vscode'] })

process.stdout.write(`Built ${dist} and ${extension}\n`)
