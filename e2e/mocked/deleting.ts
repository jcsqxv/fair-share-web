import type { BrowserContext, Page } from '@playwright/test'

import { pageOf } from '../../src/test/data'
import { mockEnv } from '../addresses'
import { expect, type FakeApi, type Refusal } from './fixtures'
import { session } from './keycloak'

/** What the browser sends to the API and Keycloak's token address. */
export function watch(context: BrowserContext) {
  const calls: string[] = []
  context.on('request', (request) => {
    const { origin, pathname } = new URL(request.url())
    if (request.method() === 'OPTIONS') return
    if (
      origin === new URL(mockEnv.VITE_API_URL).origin ||
      /token$/.test(pathname)
    )
      calls.push(`${request.method()} ${pathname}`)
  })
  return calls
}

/** In this tab, and not again once the app has emptied its storage. */
export async function signIn(page: Page) {
  await page.goto('/favicon.svg')
  await page.evaluate(
    ([key, user]) => sessionStorage.setItem(key!, user!),
    session,
  )
}

/** Up to Keycloak's page, where the person has to confirm. */
export async function askToDelete(
  page: Page,
  api: FakeApi,
  answer: Refusal | { signInDeleted: boolean },
) {
  api.set({ 'GET /groups': pageOf([]), 'DELETE /account': answer })
  await signIn(page)
  await page.goto('/account/delete')
  await pressContinue(page)
  await says(page, 'Confirm it’s you')
}

export async function pressContinue(page: Page) {
  await page.getByRole('button', { name: 'Delete account' }).click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Continue' })
    .click()
}

/** With the password, as far as Keycloak's page here asks for one. */
export const confirm = (page: Page) =>
  page.getByRole('link', { name: 'Continue' }).click()

export const says = (page: Page, name: string) =>
  expect(page.getByRole('heading', { name, exact: true })).toBeVisible()

/** Nobody is signed in by itself, here or in a new tab, nor was before. */
export async function expectSignedOut(page: Page, calls: string[]) {
  const other = await page.context().newPage()
  for (const tab of [page, other]) {
    await tab.goto('/')
    await says(tab, 'Share costs. End up square.')
  }
  const last = calls.findIndex((call) => call.startsWith('DELETE'))
  expect(last).toBeGreaterThanOrEqual(0)
  expect(calls.slice(last + 1)).toEqual([])
}
