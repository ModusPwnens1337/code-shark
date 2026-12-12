import { runCli } from '@/src/endpoints/cli'

runCli(['start', ...process.argv.slice(2)])
