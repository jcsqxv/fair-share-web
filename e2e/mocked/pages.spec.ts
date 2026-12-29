import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

import { sections } from '../../src/account/sections'
import {
  account,
  ama,
  balancesOf,
  debt,
  groceries,
  group,
  kofi,
  recurring,
  objection,
  pageOf,
  settlement,
  taxi,
  withObjections,
} from '../../src/test/data'
import { comments, expect, signIn, test } from './fixtures'
import { fillUp, refused, twice } from './longLists'

const g = `/groups/${group.id}`

/** Every page, by its address. */
const pages = {
  Home: '/',
  'The tour': '/tour',
  'The tour, an expense': '/tour/2',
  'The tour, balances': '/tour/3',
  'The tour, a payment': '/tour/4',
  'New group': '/groups/new',
  'Join a group': '/join',
  'An invite': '/join/aB3_x-9',
  Notifications: '/notifications',
  'Read notifications': '/notifications?show=read',
  Account: '/account',
  ...Object.fromEntries(
    sections.map(({ id, title }) => [`Account, ${title}`, `/account/${id}`]),
  ),
  'A group': g,
  Balances: `${g}/balances`,
  'How it was worked out': `${g}/balances/worked-out`,
  People: `${g}/people`,
  Settings: `${g}/settings`,
  Activity: `${g}/activity`,
  'An expense': `${g}/expenses/${groceries.id}`,
  'An expense on hold': `${g}/expenses/${taxi.id}`,
  'Editing one on hold': `${g}/expenses/${taxi.id}/edit`,
  'Add an expense': `${g}/expenses/new`,
  'Edit an expense': `${g}/expenses/${groceries.id}/edit`,
  'A payment': `${g}/settlements/${settlement.id}`,
  'A payment sent twice': `${g}/settlements/${twice.id}`,
  'New proof': `${g}/settlements/${refused.id}/proof`,
  'Settle up': `${g}/settle`,
  'Paying someone': `${g}/settle?to=${kofi.userId}`,
  'A recurring expense': `${g}/recurring-expenses/${recurring.id}`,
  'Edit a recurring expense': `${g}/recurring-expenses/${recurring.id}/edit`,
  Unsubscribed: '/unsubscribe?token=token',
  'Privacy policy': '/privacy',
  Terms: '/terms',
  'Not found': '/nowhere',
}

async function open(page: Page, path: string) {
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForLoadState('networkidle')
}

/** A window wider than the content, with the width that the content may have. */
const large = [
  [2560, 110 * 18],
  [1920, 110 * 16],
] as const

/** Nothing scrolls sideways, and the content keeps to the middle. */
async function expectFits(page: Page, widths: readonly number[]) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 })
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    )
    expect(over, `wider than ${width}`).toBeLessThanOrEqual(0)
  }
}

/** In the middle of what the sidebars leave. */
async function expectCentred(page: Page) {
  for (const [width, most] of large) {
    await expectFits(page, [width])
    // Without what is only for screen readers, which is 1 px wide.
    const edges = await page.evaluate(() => {
      const across = '.page-bar, .page-band, :has(> .page-bar)'
      const inside = [
        ...document.querySelectorAll('header nav *, main *'),
      ].filter((element) => !element.matches(across) && element.clientWidth > 1)
      const boxes = inside.map((element) => element.getBoundingClientRect())
      return {
        left: Math.round(Math.min(...boxes.map(({ left }) => left))),
        right: Math.round(Math.max(...boxes.map(({ right }) => right))),
        // What is on the left of it.
        beside: document.querySelector('nav[data-sidebar]')?.clientWidth ?? 0,
      }
    })
    const side = Math.max(0, (width - edges.beside - most) / 2)
    expect(edges, `at ${width}`).toMatchObject({
      left: edges.beside + side,
      right: width - side,
    })
  }
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const list = (results: typeof violations) =>
    results.flatMap(({ id, nodes }) =>
      nodes.map(
        ({ html, failureSummary }) => `${id}: ${html} ${failureSummary}`,
      ),
    )
  expect(list(violations)).toEqual([])
}

/** Someone to pay, for the pages about paying. */
test.beforeEach(({ api }) =>
  api.set({
    [`GET ${g}/settlements/${twice.id}`]: twice,
    [`GET ${g}/settlements/${refused.id}`]: refused,
    [`GET ${g}/settlements/${twice.id}/comments`]: pageOf(comments),
    [`GET ${g}/balances`]: balancesOf([debt(ama, kofi, 6240)]),
    [`GET ${g}/expenses/${taxi.id}`]: withObjections(
      taxi,
      objection(ama, 'I walked home that evening.', {
        status: 'ANSWERED',
        answer: 'You got out at the junction, remember?',
        answeredBy: { id: kofi.userId, displayName: kofi.displayName },
        canInsist: true,
      }),
    ),
  }),
)

for (const [name, path] of Object.entries(pages)) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${name} is accessible, ${colorScheme}`, async ({ page }) => {
      await signIn(page, {})
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      await open(page, path)
      await expectAccessible(page)
      await page.setViewportSize({ width: 390, height: 800 })
      await expectAccessible(page)
    })
  }

  // 640 is a computer at 200% zoom, and 320 at 400%.
  test(`${name} fits any width when full`, async ({ page, api }) => {
    fillUp(api)
    await signIn(page, {})
    await open(page, path)
    await expectCentred(page)
    // 1101 and 768 leave the page the least beside the groups.
    await expectFits(page, [1280, 1101, 768, 640, 390, 320])
  })
}

for (const [name, path] of [
  ['recurring expenses', `${g}/expenses/new`],
  ['how it was worked out', `${g}/balances`],
  ['approving people', `${g}/people`],
] as const)
  test(`the hint about ${name} is accessible and fits`, async ({
    page,
    api,
  }) => {
    api.set({
      'GET /account': { ...account, seen: ['tour'] },
    })
    await signIn(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page, path)
    await expect(page.getByRole('button', { name: 'Got it' })).toBeVisible()
    await expectAccessible(page)
    await page.setViewportSize({ width: 320, height: 800 })
    await expectAccessible(page)
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    )
    expect(over).toBeLessThanOrEqual(0)
  })

for (const [name, path] of [
  ['the landing page', '/'],
  ['the sign-in page of an invite', '/join/aB3_x-9'],
] as const)
  for (const colorScheme of ['light', 'dark'] as const)
    test(`${name} is accessible and fits, ${colorScheme}`, async ({ page }) => {
      // It asks Keycloak once whether the person is signed in there.
      await page.addInitScript(() =>
        sessionStorage.setItem('sessionChecked', 'yes'),
      )
      await page.emulateMedia({ colorScheme })
      await open(page, path)
      await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
      await expectCentred(page)
      for (const width of [1280, 640, 390, 320]) {
        await expectFits(page, [width])
        await expectAccessible(page)
      }
    })
