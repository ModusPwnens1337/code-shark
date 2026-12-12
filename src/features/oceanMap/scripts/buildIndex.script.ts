import { createOceanMapService } from '@/src/features/oceanMap/oceanMap.factory'

async function main(): Promise<void> {
    const index = await createOceanMapService().buildIndex()
    process.stdout.write(`Indexed ${index.files} files and ${index.symbols} symbols in ${index.ms}ms\n`)
}

main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`)
    process.exit(1)
})
