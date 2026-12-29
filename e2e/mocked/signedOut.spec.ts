import type { Page } from '@playwright/test'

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
import { keycloak, mockKeycloak, signInOnce } from './keycloak'

const g = `/groups/${group.id}`
const dark = 'rgb(24, 24, 28)'
const white = 'rgb(255, 255, 255)'

async function signOut(page: Page) {
  await page.getByRole('button', { name: /your account$/ }).click()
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
  const heading = page.getByRole('heading', { name: 'Make a group' })
  await heading.evaluate((element) => element.scrollIntoView())
  const bar = (await page.getByRole('banner').boundingBox())!
  expect(bar.y).toBe(0)
  expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(bar.height)
})
