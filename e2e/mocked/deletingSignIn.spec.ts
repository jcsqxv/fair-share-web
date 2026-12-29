import type { BrowserContext, Page } from '@playwright/test'

import { pageOf } from '../../src/test/data'
import { mockEnv } from '../addresses'
import { expect, Refusal, test, type FakeApi } from './fixtures'
import { keycloak, mockKeycloak, session } from './keycloak'

/** What the browser sends to the API and Keycloak's token address. */
function watch(context: BrowserContext) {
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
async function signIn(page: Page) {
  await page.goto('/favicon.svg')
  await page.evaluate(
    ([key, user]) => sessionStorage.setItem(key!, user!),
    session,
  )
}

async function deleteAccount(page: Page, api: FakeApi, answer?: Refusal) {
  api.set({ 'GET /groups': pageOf([]), 'DELETE /account': answer })
  await signIn(page)
  await page.goto('/account/delete')
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete account' })
    .click()
}

const says = (page: Page, name: string) =>
  expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
const isKept = (page: Page) =>
  expect(page.getByText('Your sign-in still exists.')).toBeVisible()

/** Nobody is signed in by itself, here or in a new tab, nor was before. */
async function expectSignedOut(page: Page, calls: string[]) {
  const other = await page.context().newPage()
  for (const tab of [page, other]) {
    await tab.goto('/')
    await says(tab, 'Share costs. End up square.')
  }
  const last = calls.findIndex((call) => call.startsWith('DELETE'))
  expect(last).toBeGreaterThanOrEqual(0)
  expect(calls.slice(last + 1)).toEqual([])
}

test('deletes the sign-in, and leaves nothing behind', async ({
  page,
  context,
  api,
}) => {
  await mockKeycloak(context)
  const calls = watch(context)
  await deleteAccount(page, api)
  await page.getByRole('link', { name: 'Delete my sign-in' }).click()
  await page.getByRole('link', { name: 'Go to FairShare' }).click()
  await says(page, 'Your account is deleted')
  await expect(page.getByText('nothing about you is left')).toBeVisible()
  const kept = await page.evaluate(() => [
    Object.keys(localStorage),
    Object.keys(sessionStorage).sort(),
  ])
  expect(kept).toEqual([[], ['sessionChecked', 'signedOut', 'signedOutSeen']])
  await expectSignedOut(page, calls)
})

test('keeps the sign-in without using its code', async ({
  page,
  context,
  api,
}) => {
  await mockKeycloak(context)
  const calls = watch(context)
  await deleteAccount(page, api)
  const ended = page.waitForRequest(/\/logout\?id_token_hint=/)
  await page.getByRole('link', { name: 'Keep it' }).click()
  await ended
  await isKept(page)
  await page.getByRole('link', { name: 'privacy policy' }).click()
  await says(page, 'Privacy policy')
  await expect(
    page.getByRole('heading', { name: 'Who is responsible' }),
  ).toBeInViewport()
  await expectSignedOut(page, calls)
})

for (const [name, comeBack] of [
  ['going back', (page: Page) => page.goBack()],
  ['opening the app', (page: Page) => page.goto('/groups/new')],
] as const)
  test(`stays signed out after ${name} from there`, async ({
    page,
    context,
    api,
  }) => {
    await mockKeycloak(context)
    const calls = watch(context)
    await deleteAccount(page, api)
    await says(page, 'Delete your sign-in')
    await comeBack(page)
    await isKept(page)
    await expectSignedOut(page, calls)
  })

test('stays signed out after closing the tab there', async ({
  page,
  context,
  api,
}) => {
  await mockKeycloak(context)
  const calls = watch(context)
  await deleteAccount(page, api)
  await says(page, 'Delete your sign-in')
  const next = await context.newPage()
  await page.close()
  await expectSignedOut(next, calls)
})

test('signs out the other tabs too', async ({ page, context, api }) => {
  await mockKeycloak(context)
  const other = await context.newPage()
  await api.listen(other)
  await signIn(other)
  await other.goto('/account/emails')
  await expect(
    other.getByRole('button', { name: /your account$/ }),
  ).toBeVisible()
  await deleteAccount(page, api)
  await says(page, 'Delete your sign-in')
  await says(other, 'Your account is deleted')
})

test('says so when Keycloak can’t be reached', async ({
  page,
  context,
  api,
}) => {
  await context.route(`${keycloak}/**`, (route) => route.abort())
  await deleteAccount(page, api)
  await isKept(page)
})

test('never opens Keycloak when the API refuses', async ({
  page,
  context,
  api,
}) => {
  const asked = await mockKeycloak(context)
  await deleteAccount(
    page,
    api,
    new Refusal({
      status: 400,
      code: 'ACCOUNT_DELETION_BLOCKED',
      message: 'Not yet',
      details: [{ field: '1', message: 'You’re the only admin of Flat 4B.' }],
    }),
  )
  await expect(page.getByText(/^Nothing was deleted/)).toBeVisible()
  expect(asked).toEqual([])
})
