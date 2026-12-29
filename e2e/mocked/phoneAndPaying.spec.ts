import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

import {
  account,
  ama,
  balancesOf,
  debt,
  esi,
  group,
  kofi,
  kofisMomo,
} from '../../src/test/data'
import { expect, signIn, test } from './fixtures'
import { fillUp } from './longLists'

const g = `/groups/${group.id}`
const pay = `${g}/settle?to=${kofi.userId}`

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
}

const over = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

/** The new parts, and what is opened or focused in them. */
const parts = {
  'the profile': [
    '/account/profile',
    (page: Page) => page.getByLabel('Phone number, optional').focus(),
  ],
  'where to get paid': [
    '/account/getting-paid',
    (page: Page) => page.getByRole('button', { name: /^Edit/ }).first().focus(),
  ],
  'the own row': [
    `${g}/people`,
    (page: Page) => page.getByRole('button', { name: /^You / }).click(),
  ],
  'the row of someone with a number': [
    `${g}/people`,
    (page: Page) =>
      page
        .getByRole('region', { name: /members$/ })
        .getByRole('button')
        .nth(1)
        .click(),
  ],
  'the form for where to get paid': [
    '/account/getting-paid',
    (page: Page) => page.getByRole('button', { name: /^Edit/ }).first().click(),
  ],
} as const

for (const [name, [path, open]] of Object.entries(parts)) {
  for (const colorScheme of ['light', 'dark'] as const)
    test(`${name} is accessible, ${colorScheme}`, async ({ page, api }) => {
      api.set({
        'GET /account': { ...account, phoneNumber: '+233245550134' },
        [`GET ${g}`]: {
          ...group,
          members: [
            { ...ama, phoneNumberShown: true },
            { ...kofi, phoneNumber: '+233205550178' },
            esi,
          ],
        },
      })
      await signIn(page)
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      await page.goto(path)
      await open(page)
      await expectAccessible(page)
      await page.setViewportSize({ width: 390, height: 800 })
      await expectAccessible(page)
    })

  test(`${name} fits when full, and with large text`, async ({ page, api }) => {
    fillUp(api)
    await signIn(page)
    await page.goto(path)
    await open(page)
    for (const width of [1280, 640, 390, 320]) {
      await page.setViewportSize({ width, height: 800 })
      expect(await over(page), `wider than ${width}`).toBeLessThanOrEqual(0)
    }
    await page.setViewportSize({ width: 390, height: 800 })
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%'
    })
    expect(await over(page), 'with large text').toBeLessThanOrEqual(0)
  })
}

test('a number is copied with the keyboard, and kept nowhere', async ({
  page,
  api,
}) => {
  api.set({
    [`GET ${g}/balances`]: balancesOf([debt(ama, kofi, 6240)]),
    [`GET ${g}/members/${kofi.userId}/payment-details`]: [
      {
        ...kofisMomo,
        changedAt: '2026-12-25T09:00:00Z',
        changedRecently: true,
      },
    ],
  })
  const logged: string[] = []
  page.on('console', (message) => logged.push(message.text()))
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (text: string) => {
          document.title = `copied ${text}`
          return Promise.resolve()
        },
      },
    })
  })
  await signIn(page)
  await page.goto(pay)
  await expect(
    page.getByText('Changed 2 days ago. Check with Kofi'),
  ).toBeVisible()
  await page.getByRole('button', { name: /^Copy number/ }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toContainText(['Number copied'])
  await expect(page).toHaveTitle('copied 0205550178')
  const kept = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }, history.state]),
  )
  expect(kept + page.url() + logged.join()).not.toMatch(/020 ?555|MTN/)
  expect(api.sent).toEqual([])
})
