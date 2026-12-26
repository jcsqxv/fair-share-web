import { returnPath } from './session'

const KEY = 'signInDestination'

/**
 * Where the person is going. Keycloak hands it back after a successful sign-in,
 * but a failed one comes back without it, so the tab remembers it as well.
 */
export function getDestination(pathname: string, rest: string): string {
  return pathname === '/auth/callback'
    ? returnPath({ returnTo: sessionStorage.getItem(KEY) })
    : pathname + rest
}

export function rememberDestination(path: string) {
  sessionStorage.setItem(KEY, path)
}
