import type { Page } from '@playwright/test'

import {
  askToDelete,
  confirm,
  expectSignedOut,
  says,
  signIn,
  watch,
} from './deleting'
import { expect, test, type FakeApi } from './fixtures'
import { mockKeycloak } from './keycloak'

// For when the API deleted the account, but couldn't delete the sign-in.

async function deleteAccount(page: Page, api: FakeApi) {
  await askToDelete(page, api, { signInDeleted: false })
  await confirm(page)
}

const isKept = (page: Page) =>
  expect(page.getByText('Your sign-in still exists.')).toBeVisible()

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

test('says so when Keycloak can’t be reached by then', async ({
  page,
  context,
  api,
}) => {
  await mockKeycloak(context, { isGoneAfterToken: true })
  await deleteAccount(page, api)
  await isKept(page)
})
