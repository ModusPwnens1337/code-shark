import { allowedHostsFrom, isAllowedHost } from '@/src/endpoints/requestGuard.mapper'

describe('isAllowedHost', () => {
    test.each(['localhost:7777', '127.0.0.1:7778', '[::1]:7777', 'LOCALHOST'])('answers %s', (host) => {
        expect(isAllowedHost(host)).toBe(true)
    })

    test.each([undefined, '', 'evil.example:7777', 'localhost.evil.example', '127.0.0.1.nip.io:7777'])('refuses %p, which a rebound domain would send', (host) => {
        expect(isAllowedHost(host)).toBe(false)
    })

    test('answers hosts the user allowed, such as a forwarded port', () => {
        expect(isAllowedHost('shark-7777.app.github.dev', allowedHostsFrom(' Shark-7777.app.github.dev , '))).toBe(true)
    })
})
