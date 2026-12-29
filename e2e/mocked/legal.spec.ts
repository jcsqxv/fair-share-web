import type { Page } from '@playwright/test'

import { mockEnv } from '../addresses'
import { expect, signIn, test } from './fixtures'

const title = (page: Page) => page.getByRole('heading', { level: 1 })

test('opens for everyone while nothing else can be reached', async ({
  page,
  context,
}) => {
  const asked: string[] = []
  await context.route(/(api|keycloak)\.test/, (route) => {
    asked.push(route.request().url())
    return route.abort()
  })
  await page.goto('/privacy')
  await expect(title(page)).toHaveText('Privacy policy')
  await expect(page.getByText('Version from 1 January 2027')).toBeVisible()
  await expect(page.getByRole('link', { name: /@/ }).first()).toHaveAttribute(
    'href',
    /^mailto:/,
  )
  await page.getByRole('link', { name: 'Terms', exact: true }).click()
  await expect(title(page)).toHaveText('Terms')
  await expect(title(page)).toBeInViewport()
  await expect(page.getByRole('main')).toBeFocused()
  expect(asked).toEqual([])
})

test('opens for someone whose token ran out while Keycloak hangs', async ({
  page,
  context,
}) => {
  await context.route(`${mockEnv.VITE_OIDC_AUTHORITY}/**`, () => undefined)
  await page.addInitScript(
    ([key, user]) => sessionStorage.setItem(key!, user!),
    [
      `oidc.user:${mockEnv.VITE_OIDC_AUTHORITY}:${mockEnv.VITE_OIDC_CLIENT_ID}`,
      JSON.stringify({
        access_token: 'token',
        refresh_token: 'refresh',
        token_type: 'Bearer',
        profile: { sub: 'user', iss: 'issuer', aud: 'client', exp: 0, iat: 0 },
        expires_at: 1,
      }),
    ],
  )
  await page.goto('/terms')
  await expect(title(page)).toHaveText('Terms')
})

for (const isSignedIn of [true, false])
  test(`leads to a heading, signed ${isSignedIn ? 'in' : 'out'}`, async ({
    page,
  }) => {
    if (isSignedIn) await signIn(page)
    await page.goto('/privacy#how-long-it-is-kept')
    const heading = page.getByRole('heading', { name: 'How long it is kept' })
    await expect(heading).toBeInViewport({ ratio: 1 })
    const bar = (await page.getByRole('banner').boundingBox())!
    const top = (await heading.boundingBox())!.y
    expect(top).toBeGreaterThanOrEqual(bar.y + bar.height)
  })

test('is linked from the account, and leads back there', async ({ page }) => {
  await signIn(page)
  await page.goto('/account')
  await page.getByRole('link', { name: 'Terms', exact: true }).click()
  await expect(title(page)).toHaveText('Terms')
  await page.getByRole('link', { name: 'Back to Your account' }).click()
  await expect(title(page)).toHaveText('Your account')
})

test('is linked from the foot of the landing page', async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem('sessionChecked', 'yes'),
  )
  await page.goto('/')
  await page
    .getByRole('contentinfo')
    .getByRole('link', { name: 'Privacy policy' })
    .click()
  await expect(title(page)).toHaveText('Privacy policy')
})

test('prints dark on white, without the bar', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('appearance', 'dark'))
  await signIn(page)
  await page.goto('/privacy')
  await expect(title(page)).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('banner')).toBeHidden()
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  )
  await expect(title(page)).toHaveCSS('color', 'rgb(23, 23, 28)')
})
