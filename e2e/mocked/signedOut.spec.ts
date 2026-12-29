import type { BrowserContext, Page } from '@playwright/test'

import {
  ama,
  balancesOf,
  debt,
  groceries,
  group,
  kofi,
} from '../../src/test/data'
import { mockEnv } from '../addresses'
import { expect, test, today } from './fixtures'

const g = `/groups/${group.id}`
const keycloak = mockEnv.VITE_OIDC_AUTHORITY
const expiresAt = today.getTime() / 1000 + 86_400
const encode = (part: object) =>
  Buffer.from(JSON.stringify(part)).toString('base64url')
const idToken = `${encode({ alg: 'none' })}.${encode({
  sub: 'user',
  iss: keycloak,
  aud: mockEnv.VITE_OIDC_CLIENT_ID,
  exp: expiresAt,
  iat: expiresAt - 86_400,
})}.x`

const dark = 'rgb(24, 24, 28)'
const white = 'rgb(255, 255, 255)'

/** Signs in once, so that the session can also end. */
const signInOnce = (page: Page) =>
  page.addInitScript(
    ([key, user]) => {
      // Before the app, as this runs on Keycloak's pages too.
      if (location.port !== '3100' || sessionStorage.getItem('test')) return
      sessionStorage.setItem('test', 'yes')
      sessionStorage.setItem(key!, user!)
    },
    [
      `oidc.user:${keycloak}:${mockEnv.VITE_OIDC_CLIENT_ID}`,
      JSON.stringify({
        access_token: 'token',
        id_token: idToken,
        token_type: 'Bearer',
        scope: 'openid',
        profile: { sub: 'user', iss: 'issuer', aud: 'client', exp: 0, iat: 0 },
        expires_at: expiresAt,
      }),
    ],
  )

/** Keycloak, as far as signing in and out needs it. Counts the sign-ins. */
async function mockKeycloak(context: BrowserContext) {
  const asked: URL[] = []
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
  }
  await context.route(`${keycloak}/**`, async (route) => {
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
    if (url.pathname.endsWith('/logout'))
      return goTo(url.searchParams.get('post_logout_redirect_uri')!)
    if (url.pathname.endsWith('/auth')) {
      asked.push(url)
      const { redirect_uri: back, state } = Object.fromEntries(url.searchParams)
      return goTo(`${back}?code=c&state=${state}`)
    }
    return route.fulfill({
      headers,
      json: {
        access_token: 'token',
        id_token: idToken,
        token_type: 'Bearer',
        scope: 'openid',
        expires_in: 86_400,
      },
    })
  })
  return asked
}

async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Sign out' })
    .click()
}

/** Back from Keycloak, not still on the page that leads there. */
const isBack = (page: Page) => expect(page).toHaveURL('/')

const says = (page: Page, name: string) =>
  expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
const showsLanding = (page: Page) => says(page, 'Share costs. End up square.')

test('says once that the person signed out, then signs in to where they go', async ({
  page,
  context,
}) => {
  const asked = await mockKeycloak(context)
  await signInOnce(page)
  await page.goto('/account')
  await signOut(page)
  await isBack(page)
  await says(page, 'You’re signed out')
  await page.reload()
  await showsLanding(page)
  await page.goto(`${g}/people`)
  await showsLanding(page)
  // Nobody was asked for a silent sign-in along the way.
  expect(asked).toEqual([])
  await page.getByRole('button', { name: 'Sign in' }).click()
  await says(page, 'Invite people')
  await expect(page).toHaveURL(`${g}/people`)
  expect(asked).toHaveLength(1)

  // The next ending is a new one.
  await page.goto('/account')
  await signOut(page)
  await isBack(page)
  await says(page, 'You’re signed out')
  await page.getByRole('link', { name: /home$/ }).click()
  await showsLanding(page)
})

for (const [name, path, heading] of [
  ['an expense', `${g}/expenses/${groceries.id}`, 'Groceries'],
  ['paying someone', `${g}/settle?to=${kofi.userId}`, 'Pay Kofi'],
] as const)
  for (const form of ['Sign in', 'Create account'] as const)
    test(`a link to ${name} leads there after “${form}”`, async ({
      page,
      context,
      api,
    }) => {
      api.set({ [`GET ${g}/balances`]: balancesOf([debt(ama, kofi, 6240)]) })
      const asked = await mockKeycloak(context)
      await page.addInitScript(() =>
        sessionStorage.setItem('sessionChecked', 'yes'),
      )
      await page.goto(path)
      await page.getByRole('button', { name: form }).first().click()
      await says(page, heading)
      await expect(page).toHaveURL(path)
      expect(asked.map((url) => url.searchParams.get('prompt'))).toEqual([
        form === 'Create account' ? 'create' : null,
      ])
    })

test('says when Keycloak couldn’t be reached, once', async ({
  page,
  context,
}) => {
  await context.route(`${keycloak}/**`, (route) => route.abort())
  await signInOnce(page)
  await page.goto('/account')
  await signOut(page)
  await says(page, 'You’re signed out here')
  await page.reload()
  await showsLanding(page)
})

test('Light goes from every tab when signing out', async ({
  page,
  context,
  api,
}) => {
  await mockKeycloak(context)
  const other = await context.newPage()
  await other.clock.setFixedTime(today)
  await api.listen(other)
  for (const tab of [page, other]) {
    await tab.emulateMedia({ colorScheme: 'dark' })
    await signInOnce(tab)
    await tab.goto('/account/appearance')
  }
  await page.getByRole('radio', { name: 'Light' }).check()
  for (const tab of [page, other])
    await expect(tab.locator('body')).toHaveCSS('background-color', white)
  await signOut(page)
  await isBack(page)
  await says(page, 'You’re signed out')
  for (const tab of [page, other])
    await expect(tab.locator('body')).toHaveCSS('background-color', dark)
  await page.reload()
  await showsLanding(page)
  await expect(page.locator('body')).toHaveCSS('background-color', dark)
})

test('Light stays when the session expires', async ({ page, context }) => {
  await mockKeycloak(context)
  await page.emulateMedia({ colorScheme: 'dark' })
  await signInOnce(page)
  await page.goto('/account/appearance')
  await page.getByRole('radio', { name: 'Light' }).check()
  await page.route(`${mockEnv.VITE_API_URL}/api/v1/**`, (route) =>
    route.fulfill({
      status: 401,
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: { status: 401, code: 'UNAUTHORIZED', message: 'Expired' },
    }),
  )
  await page.goto(`${g}/people`)
  await says(page, 'You were signed out')
  await expect(page.locator('body')).toHaveCSS('background-color', white)
  await page.reload()
  await showsLanding(page)
  await expect(page.locator('body')).toHaveCSS('background-color', white)
})

test('nothing on the landing page hides behind its bar', async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem('sessionChecked', 'yes'),
  )
  await page.setViewportSize({ width: 390, height: 500 })
  await page.goto('/')
  await showsLanding(page)
  const last = page.getByRole('button', { name: 'Create account' }).last()
  await last.focus()
  await expect(last).toBeInViewport({ ratio: 1 })
  const heading = page.getByRole('heading', { name: 'How it works' })
  await heading.evaluate((element) => element.scrollIntoView())
  const bar = (await page.getByRole('banner').boundingBox())!
  expect(bar.y).toBe(0)
  expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(bar.height)
})
