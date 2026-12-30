import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { packageVersion } from '@/src/utility/packageRoot.utility'

describe('packageVersion', () => {
    test('is the version in package.json', () => {
        const { version } = JSON.parse(readFileSync(join(__dirname, '../../../package.json'), 'utf8'))

        expect(packageVersion()).toBe(version)
    })
})
