import { account, pageOf } from '../../src/test/data'
import { expect, signIn, test } from './fixtures'

const tourCode = /assets\/TourPage-/

test.beforeEach(({ page }) => signIn(page))

test('the tour opens once, and keeps its step', async ({ page, api }) => {
  api.set({
    'GET /account': { ...account, seen: [] },
    'GET /account/to-do': [],
    'GET /account/join-requests': [],
    'GET /groups': pageOf([]),
    'PUT /account/seen/tour': undefined,
  })
  const step = (n: number) =>
    page.getByRole('heading', { level: 1, name: `${n} of 4` })
  await page.goto('/')
  await expect(step(1)).toBeFocused()
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(step(2)).toBeFocused()
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(step(3)).toBeFocused()
  await page.reload()
  await expect(step(3)).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(step(2)).toBeVisible()
  await page.goBack()
  await expect(step(1)).toBeVisible()
  await page.goBack()
  // Even though the account still says that it wasn't seen.
  await expect(
    page.getByRole('heading', { name: 'Make your first group' }),
  ).toBeVisible()
  expect(api.sent).toEqual(['PUT /account/seen/tour'])
})

test('the tour’s code comes only with the tour', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (request) => {
    if (tourCode.test(request.url())) asked.push(request.url())
  })
  await page.goto('/account')
  const link = page.getByRole('link', { name: /^How FairShare works/ })
  await expect(link).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(asked).toEqual([])
  await link.click()
  await expect(page.getByRole('heading', { name: '1 of 4' })).toBeVisible()
  expect(asked).not.toEqual([])
})
