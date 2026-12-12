/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    moduleNameMapper: {
        '^@/src/(.*)$': '<rootDir>/src/$1',
    },
    roots: ['<rootDir>/src'],
    transform: {
        '^.+\\.ts$': ['ts-jest', {
            isolatedModules: true,
            diagnostics: false,
        }],
        '^.+\\.browser\\.mjs$': '<rootDir>/tools/jestTextTransform.cjs',
    },
}
