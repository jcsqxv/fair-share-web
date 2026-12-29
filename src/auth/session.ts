import {
  ErrorResponse,
  UserManager,
  WebStorageStateStore,
  type User,
} from 'oidc-client-ts'

import { env } from '@/config/env'
import { isAccountDeleted } from './accountDeleted'
import { skipSessionCheck } from './sessionCheck'
import { expireSession, forgetSignedOut } from './signOut'

/** What every sign-in has in common. */
export const signInSettings = {
  authority: env.oidcAuthority,
  client_id: env.oidcClientId,
  redirect_uri: `${window.location.origin}/auth/callback`,
  scope: 'openid profile email',
}

// Authorization code flow with PKCE, which oidc-client-ts always uses.
export const userManager = new UserManager({
  ...signInSettings,
  post_logout_redirect_uri: `${window.location.origin}/`,
  // Survives a reload, and is gone when the tab closes.
  userStore: new WebStorageStateStore({ store: window.sessionStorage }),
  automaticSilentRenew: true,
})

// A sign-in or a renewal, not the reading of a stored session, which can come
// after that session was refused.
userManager.events.addUserLoaded(() => {
  // A renewal that was on its way when the account was deleted.
  if (isAccountDeleted()) void endSession()
  else forgetSignedOut()
})

let renewal: Promise<User | null> | undefined

/**
 * Gets new tokens. Calls made together share one renewal, so a refresh token is
 * never used twice.
 */
export function renew(): Promise<User | null> {
  renewal ??= userManager
    .signinSilent()
    .catch(async (error: unknown) => {
      if (!isRefusal(error)) throw error
      await expireSession()
      return null
    })
    .finally(() => {
      renewal = undefined
    })
  return renewal
}

// Keycloak answering no, rather than not answering or being in trouble.
const isRefusal = (error: unknown) =>
  error instanceof ErrorResponse &&
  error.error !== 'server_error' &&
  error.error !== 'temporarily_unavailable'

/**
 * The stored user, renewed first if the token ran out, such as after sleep.
 * Throws when Keycloak couldn't be asked, which leaves the session as it is.
 */
export async function getSession(): Promise<User | null> {
  // A new token would make the API start a new account.
  if (isAccountDeleted()) return null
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
