import type { BrowserContext, Page } from '@playwright/test'

import { appUrl, mockEnv } from '../addresses'
import { today } from './fixtures'

export const keycloak = mockEnv.VITE_OIDC_AUTHORITY
const expiresAt = today.getTime() / 1000 + 86_400
const encode = (part: object) =>
  Buffer.from(JSON.stringify(part)).toString('base64url')
const idTokenOf = (sub: string) =>
  `${encode({ alg: 'none' })}.${encode({
    sub,
    iss: keycloak,
    aud: mockEnv.VITE_OIDC_CLIENT_ID,
    exp: expiresAt,
    iat: expiresAt - 86_400,
  })}.x`

/** Where the app looks for a session, and one that can also end. */
export const session = [
  `oidc.user:${keycloak}:${mockEnv.VITE_OIDC_CLIENT_ID}`,
  JSON.stringify({
    access_token: 'token',
    id_token: idTokenOf('user'),
    token_type: 'Bearer',
    scope: 'openid',
    profile: { sub: 'user', iss: 'issuer', aud: 'client', exp: 0, iat: 0 },
    expires_at: expiresAt,
  }),
]

/** Signs in once, so that the session can also end. */
export const signInOnce = (page: Page) =>
  page.addInitScript(([key, user]) => {
    // Before the app, as this runs on Keycloak's pages too.
    if (location.port !== '3100' || sessionStorage.getItem('test')) return
    sessionStorage.setItem('test', 'yes')
    sessionStorage.setItem(key!, user!)
  }, session)

type MockKeycloakOptions = {
  /** Who signs in when asked to confirm. */
  as?: string
  /** Whether it stops answering once it has given out a token. */
  isGoneAfterToken?: boolean
}

/**
 * Keycloak, as far as signing in and out needs it, and confirming and deleting
 * the sign-in. Counts the sign-ins.
 */
export async function mockKeycloak(
  context: BrowserContext,
  { as = 'user', isGoneAfterToken = false }: MockKeycloakOptions = {},
) {
  const asked: URL[] = []
  let isGone = false
  let hasSession = true
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
  }
  await context.route(`${keycloak}/**`, async (route) => {
    if (isGone) return route.abort()
    const url = new URL(route.request().url())
    const goTo = (address: string) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<script>location.replace(${JSON.stringify(address)})</script>`,
      })
    if (url.pathname.endsWith('/openid-configuration'))
      return route.fulfill({
        headers,
        json: {
          issuer: keycloak,
          authorization_endpoint: `${keycloak}/auth`,
          token_endpoint: `${keycloak}/token`,
          end_session_endpoint: `${keycloak}/logout`,
        },
      })
    if (url.pathname.endsWith('/logout')) {
      hasSession = false
      return goTo(url.searchParams.get('post_logout_redirect_uri')!)
    }
    if (url.pathname.endsWith('/deleted')) {
      hasSession = false
      return route.fulfill({
        contentType: 'text/html',
        body: `<h1>Your sign-in is deleted</h1><a href="${appUrl}/">Go to FairShare</a>`,
      })
    }
    if (url.pathname.endsWith('/auth')) {
      asked.push(url)
      const { redirect_uri: back, state } = Object.fromEntries(url.searchParams)
      if (url.searchParams.get('kc_action') === 'delete_account')
        return route.fulfill({
          contentType: 'text/html',
          body: `<h1>Delete your sign-in</h1><a href="${keycloak}/deleted">Delete my sign-in</a>
            <a href="${back}?kc_action_status=cancelled&code=c&state=${state}">Keep it</a>`,
        })
      if (url.searchParams.get('prompt') === 'login')
        return route.fulfill({
          contentType: 'text/html',
          body: `<meta charset="utf-8"><h1>Confirm it’s you</h1>
            <a href="${back}?code=c&state=${encodeURIComponent(state!)}">Continue</a>
            <a href="${back}?error=access_denied&state=${encodeURIComponent(state!)}">Cancel</a>`,
        })
      if (url.searchParams.get('prompt') === 'none' && !hasSession)
        return goTo(`${back}?error=login_required&state=${state}`)
      hasSession = true
      return goTo(`${back}?code=c&state=${state}`)
    }
    isGone = isGoneAfterToken
    return route.fulfill({
      headers,
      json: {
        access_token: 'token',
        id_token: idTokenOf(as),
        token_type: 'Bearer',
        scope: 'openid',
        expires_in: 86_400,
      },
    })
  })
  return asked
}
