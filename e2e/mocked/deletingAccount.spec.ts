import type { Page } from '@playwright/test'

import { group, pageOf } from '../../src/test/data'
import { appUrl, mockEnv } from '../addresses'
import {
  askToDelete,
  confirm,
  expectSignedOut,
  pressContinue,
  says,
  signIn,
  watch,
} from './deleting'
import { expect, Refusal, test, today, type FakeApi } from './fixtures'
import { mockKeycloak } from './keycloak'

const done = { signInDeleted: true }
const tooOld = new Refusal({
  status: 403,
  code: 'FRESH_SIGN_IN_REQUIRED',
  message: 'Sign in again to do this.',
  details: [],
})
const sent = (api: FakeApi) =>
  api.sent.filter((call) => call.startsWith('DELETE'))

/** The page for deleting says why, still signed in, and can start again. */
async function expectKept(page: Page, api: FakeApi, words: string, times = 0) {
  await expect(page.getByRole('alert').getByText(words)).toBeVisible()
  await expect(page).toHaveURL('/account/delete')
  await expect(
    page.getByRole('button', { name: 'Delete account' }),
  ).toBeEnabled()
  expect(sent(api)).toHaveLength(times)
  // Loading it again neither deletes nor says so once more.
  await page.reload()
  await expect(
    page.getByRole('button', { name: 'Delete account' }),
  ).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(sent(api)).toHaveLength(times)
}

test('deletes after confirming, and leaves nothing behind', async ({
  page,
  context,
  api,
}) => {
  const asked = await mockKeycloak(context)
  const calls = watch(context)
  await askToDelete(page, api, done)
  expect(sent(api)).toEqual([])
  expect(asked.map((url) => url.searchParams.get('prompt'))).toEqual(['login'])
  await confirm(page)
  await says(page, 'Your account is deleted')
  await expect(
    page.getByText('Your email and password are gone as well.'),
  ).toBeVisible()
  // Nothing else of the app was asked for with the new sign-in.
  const token = calls.findIndex((call) => call.endsWith('/token'))
  expect(calls.slice(token + 1)).toEqual(['DELETE /api/v1/account'])
  expect(
    await page.evaluate(() => [
      Object.entries(localStorage),
      Object.keys(sessionStorage).sort(),
    ]),
  ).toEqual([
    // Says so to the other tabs, and nothing about the person.
    [['accountDeleted', 'with-sign-in']],
    ['sessionChecked', 'signedOut', 'signedOutSeen'],
  ])
  await page.getByRole('link', { name: 'Back to the start' }).click()
  await says(page, 'Share costs. End up square.')
  await expect(page).toHaveURL('/')
  await expectSignedOut(page, calls)
  expect(asked).toHaveLength(1)
})

test('going back after that shows and deletes nothing', async ({
  page,
  context,
  api,
}) => {
  await mockKeycloak(context)
  const calls = watch(context)
  await askToDelete(page, api, done)
  const answer = await page
    .getByRole('link', { name: 'Continue' })
    .getAttribute('href')
  await confirm(page)
  await says(page, 'Your account is deleted')
  await page.goBack()
  await says(page, 'Confirm it’s you')
  // The same answer, or a new one from a page that was still open.
  await confirm(page)
  await says(page, 'Share costs. End up square.')
  await page.goto(answer!)
  await says(page, 'Share costs. End up square.')
  await expectSignedOut(page, calls)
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
  await askToDelete(page, api, done)
  await confirm(page)
  await says(page, 'Your account is deleted')
  await says(other, 'Your account is deleted')
  await expect(other.getByText('gone as well')).toBeVisible()
  await expect(other.getByText('Ama')).toHaveCount(0)
})

test('keeps the account after Cancel', async ({ page, context, api }) => {
  await mockKeycloak(context)
  await askToDelete(page, api, done)
  await page.getByRole('link', { name: 'Cancel' }).click()
  await expectKept(page, api, 'You didn’t confirm, so nothing was deleted.')
})

test('keeps it after going back, also when confirmed later', async ({
  page,
  context,
  api,
}) => {
  await mockKeycloak(context)
  await askToDelete(page, api, done)
  await page.goBack()
  await expect(page.getByRole('alert')).toHaveText(/nothing was deleted/)
  await page.goForward()
  await says(page, 'Confirm it’s you')
  await confirm(page)
  await expectKept(page, api, 'You didn’t confirm, so nothing was deleted.')
})

test('keeps it when confirming took too long', async ({
  page,
  context,
  api,
}) => {
  await mockKeycloak(context)
  await askToDelete(page, api, done)
  await page.clock.setFixedTime(new Date(today.getTime() + 6 * 60_000))
  await confirm(page)
  await expectKept(page, api, 'That took too long, so nothing was deleted.')
})

test('keeps it when someone else signs in', async ({ page, context, api }) => {
  await mockKeycloak(context, { as: 'someone-else' })
  await askToDelete(page, api, done)
  await confirm(page)
  await expectKept(page, api, 'You signed in to another account')
})

test('keeps it for an address from elsewhere', async ({
  page,
  context,
  api,
}) => {
  await mockKeycloak(context)
  await askToDelete(page, api, done)
  const answer = await page
    .getByRole('link', { name: 'Continue' })
    .getAttribute('href')
  // The very same one, in another tab.
  const other = await context.newPage()
  await other.clock.setFixedTime(today)
  await api.listen(other)
  await signIn(other)
  await other.goto(answer!)
  await expectKept(other, api, 'You didn’t confirm, so nothing was deleted.')
  // Made up, in the tab that waits for one.
  await page.goto(`${appUrl}/auth/callback?code=c&state=x;delete-account`)
  await expectKept(page, api, 'You didn’t confirm, so nothing was deleted.')
  await page.goto(answer!)
  await expectKept(page, api, 'You didn’t confirm, so nothing was deleted.')
  for (const path of ['/account/delete?code=c', '/account/delete#confirmed']) {
    await page.goto(path)
    await expect(
      page.getByRole('button', { name: 'Delete account' }),
    ).toBeVisible()
  }
  expect(sent(api)).toEqual([])
})

test('asks once more when the sign-in is too old', async ({
  page,
  context,
  api,
}) => {
  const asked = await mockKeycloak(context)
  await askToDelete(page, api, tooOld)
  await confirm(page)
  await expect.poll(() => asked.length).toBe(2)
  await says(page, 'Confirm it’s you')
  await confirm(page)
  await expectKept(page, api, 'Your new sign-in couldn’t be confirmed', 2)
  expect(asked).toHaveLength(2)
})

test('shows what isn’t settled any more', async ({ page, context, api }) => {
  await mockKeycloak(context)
  await askToDelete(
    page,
    api,
    new Refusal({
      status: 400,
      code: 'ACCOUNT_DELETION_BLOCKED',
      message: 'Not yet',
      details: [
        { field: group.id, message: 'You’re the only admin of Flat 4B.' },
      ],
    }),
  )
  await confirm(page)
  await expect(page.getByText(/^Nothing was deleted/)).toBeVisible()
  await expect(page.getByRole('link', { name: /only admin/ })).toHaveAttribute(
    'href',
    `/groups/${group.id}`,
  )
  expect(sent(api)).toHaveLength(1)
})

/** The API never answers, having deleted the account or not. */
const loseAnswer = (page: Page, react = () => {}) =>
  page.route(`${mockEnv.VITE_API_URL}/api/v1/account`, (route) => {
    if (route.request().method() !== 'DELETE') return route.fallback()
    react()
    return route.abort()
  })

test('finds out that it was deleted when the answer is lost', async ({
  page,
  context,
  api,
}) => {
  const asked = await mockKeycloak(context)
  await askToDelete(page, api, done)
  await loseAnswer(page, () =>
    api.set({
      'GET /account': new Refusal({
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
        details: [],
      }),
    }),
  )
  await confirm(page)
  // Keycloak still knows them here, so the sign-in is said to be there.
  await says(page, 'Your account is deleted')
  await expect(page.getByText('Your sign-in still exists.')).toBeVisible()
  expect(asked.map((url) => url.searchParams.get('prompt'))).toEqual([
    'login',
    'none',
  ])
})

test('finds out that it wasn’t, too', async ({ page, context, api }) => {
  await mockKeycloak(context)
  await askToDelete(page, api, done)
  await loseAnswer(page)
  await confirm(page)
  await says(page, 'The connection dropped')
  await expect(page.getByText('your account wasn’t deleted')).toBeVisible({
    timeout: 10_000,
  })
})

test('can check again, and never deletes twice', async ({
  page,
  context,
  api,
}) => {
  await mockKeycloak(context)
  await askToDelete(page, api, done)
  let deletions = 0
  let isOffline = true
  await page.route(`${mockEnv.VITE_API_URL}/**`, (route) => {
    if (route.request().method() === 'DELETE') deletions += 1
    return isOffline ? route.abort() : route.fallback()
  })
  await confirm(page)
  const again = page.getByRole('button', { name: 'Check again' })
  await expect(again).toBeVisible()
  // Nor when the page is loaded again.
  await page.reload()
  await expect(again).toBeVisible()
  isOffline = false
  await again.click()
  await expect(page.getByText('your account wasn’t deleted')).toBeVisible({
    timeout: 10_000,
  })
  expect(deletions).toBe(1)
})

test('says so when Keycloak can’t be reached', async ({
  page,
  context,
  api,
}) => {
  await context.route(`${mockEnv.VITE_OIDC_AUTHORITY}/**`, (route) =>
    route.abort(),
  )
  api.set({ 'GET /groups': pageOf([]) })
  await signIn(page)
  await page.goto('/account/delete')
  await pressContinue(page)
  await expectKept(page, api, 'Couldn’t reach the sign-in page')
})
