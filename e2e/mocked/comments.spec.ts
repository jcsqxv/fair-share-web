import type { Page } from '@playwright/test'

import {
  ama,
  comment,
  group,
  kofi,
  notification,
  pageOf,
  settlement,
  taxi,
} from '../../src/test/data'
import { expect, signIn, test } from './fixtures'

const g = `/groups/${group.id}`
const expense = `${g}/expenses/${taxi.id}`
const payment = `${g}/settlements/${settlement.id}`

const many = Array.from({ length: 45 }, (_, index) =>
  comment(kofi, `Number ${45 - index}`),
)
const paged = ({ url }: { url: URL }) =>
  pageOf(many, Number(url.searchParams.get('page') ?? 0))

test.beforeEach(({ page }) => signIn(page))

/** Where something is on the screen, once nothing moves any more. */
async function topOf(page: Page, text: string) {
  const row = page.getByRole('listitem').filter({ hasText: text })
  let top = NaN
  await expect(async () => {
    const before = top
    top = (await row.boundingBox())!.y
    expect(top).toBe(before)
  }).toPass({ intervals: [100] })
  return top
}

for (const [name, address] of [
  ['an expense', expense],
  ['a payment', payment],
] as const)
  test(`earlier comments on ${name} don’t move the others`, async ({
    page,
    api,
  }) => {
    api.set({
      [`GET ${expense}`]: { ...taxi, commentCount: 45 },
      [`GET ${payment}`]: { ...settlement, commentCount: 45 },
      [`GET ${address}/comments`]: paged,
    })
    await page.goto(address)
    const more = page.getByRole('button', { name: 'Show earlier comments' })
    for (const [first, last] of [
      [26, 25],
      [6, 5],
    ]) {
      await more.scrollIntoViewIfNeeded()
      const before = await topOf(page, `Number ${first}`)
      // By keyboard, which goes on from the comment above.
      await more.focus()
      await page.keyboard.press('Enter')
      const added = page.getByRole('listitem').filter({
        has: page.getByText(`Number ${last}`, { exact: true }),
      })
      await expect(added).toBeFocused()
      const after = await topOf(page, `Number ${first}`)
      expect(Math.abs(after - before)).toBeLessThanOrEqual(1)
      await expect(added).toBeInViewport()
    }
    await expect(more).toBeHidden()
  })

test('writes a comment with the keyboard, and deletes it', async ({
  page,
  api,
}) => {
  let all = [comment(kofi, 'No, from Osu.')]
  api.set({
    [`GET ${expense}`]: () => ({ ...taxi, commentCount: all.length }),
    [`GET ${expense}/comments`]: () => pageOf(all),
    [`POST ${expense}/comments`]: ({ body }) => {
      const { text } = JSON.parse(body ?? '') as { text: string }
      const added = comment(ama, text, { id: 'mine' })
      all = [added, ...all]
      return added
    },
    [`DELETE ${expense}/comments/mine`]: undefined,
  })
  await page.goto(expense)
  const part = page.getByRole('region', { name: /^Comments/ })
  const field = part.getByRole('textbox')
  await field.focus()
  await page.keyboard.type('Thanks!')
  await page.keyboard.press('Enter')
  await page.keyboard.type('See you.')
  await page.keyboard.press('Control+Enter')
  await expect(part.getByRole('listitem').last()).toContainText('Thanks!')
  await expect(field).toHaveValue('')
  await expect(field).toBeFocused()

  await part.getByRole('button', { name: 'Delete your comment' }).press('Enter')
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('not what it said')
  all = all.map((one) =>
    one.id === 'mine'
      ? { ...one, text: null, canDelete: false, deletion: 'BY_AUTHOR' }
      : one,
  )
  await dialog.getByRole('button', { name: 'Delete it' }).click()
  const trace = part.getByRole('listitem').last()
  await expect(trace).toContainText('You deleted a comment')
  await expect(trace).toBeFocused()
})

for (const width of [1280, 390])
  test(`a notification leads to the comments at ${width}`, async ({
    page,
    api,
  }) => {
    const said = notification('COMMENT_ADDED', 'Kofi commented on Taxi home', {
      body: 'No, from Osu.',
      resourceType: 'EXPENSE',
      resourceId: taxi.id,
    })
    api.set({
      [`GET ${expense}`]: { ...taxi, commentCount: 45 },
      [`GET ${expense}/comments`]: paged,
      'GET /notifications': pageOf([said]),
      [`PATCH /notifications/${said.id}/read`]: { ...said, read: true },
    })
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/notifications')
    await page
      .getByRole('link', {
        name: width === 1280 ? 'Open expense' : /^Kofi commented/,
      })
      .click()
    const heading = page.getByRole('heading', { name: 'Comments 45' })
    await expect(heading).toBeInViewport()
    await expect(heading.locator('span').first()).toBeFocused()
    await expect
      .poll(async () => (await heading.boundingBox())!.y)
      .toBeLessThan(200)

    // Going back and forth keeps the place instead.
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(200)
    await page.goBack()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Notifications',
    )
    await page.goForward()
    await expect(heading).toBeAttached()
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(50)
  })
