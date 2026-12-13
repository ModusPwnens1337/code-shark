const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]', '::1']

export const SAFE_HEADERS: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
}

function hostName(hostHeader: string): string {
    const host = hostHeader.trim().toLowerCase()
    if (host.startsWith('[')) return host.slice(0, host.indexOf(']') + 1)
    return host.split(':')[0]
}

export function allowedHostsFrom(value: string | undefined): string[] {
    return (value ?? '')
        .split(',')
        .map((host) => host.trim().toLowerCase())
        .filter(Boolean)
}

export function isAllowedHost(hostHeader: string | undefined, extraHosts: string[] = []): boolean {
    if (!hostHeader) return false
    const name = hostName(hostHeader)
    return LOCAL_HOSTS.includes(name) || extraHosts.includes(name)
}
