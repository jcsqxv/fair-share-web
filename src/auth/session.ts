import { UserManager, WebStorageStateStore, type User } from 'oidc-client-ts'

import { env } from '@/config/env'
import { skipSessionCheck } from './sessionCheck'

// Authorization code flow with PKCE, which oidc-client-ts always uses.
export const userManager = new UserManager({
  authority: env.oidcAuthority,
  client_id: env.oidcClientId,
  redirect_uri: `${window.location.origin}/auth/callback`,
  post_logout_redirect_uri: `${window.location.origin}/`,
  scope: 'openid profile email',
  // Survives a reload, and is gone when the tab closes.
  userStore: new WebStorageStateStore({ store: window.sessionStorage }),
  automaticSilentRenew: true,
})

let renewal: Promise<User | null> | undefined

// Calls made together share one renewal, so a refresh token is never used twice.
function renew(): Promise<User | null> {
  renewal ??= userManager
    .signinSilent()
    .catch(() => null)
    .finally(() => {
      renewal = undefined
    })
  return renewal
}

/** The stored user, renewed first if the token ran out, such as after sleep. */
export async function getSession(): Promise<User | null> {
  const user = await userManager.getUser()
  return user?.expired ? renew() : user
}

/** Forgets the tokens, which takes the person to the sign-in screen. */
export async function endSession(): Promise<void> {
  skipSessionCheck()
  await userManager.removeUser()
}

/** Where to go after sign-in. Only a path inside the app is accepted. */
export function returnPath(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'returnTo' in state) {
    const { returnTo } = state
    if (typeof returnTo === 'string' && /^\/(?![/\\])/.test(returnTo)) {
      return returnTo
    }
  }
  return '/'
}
