import type { Page } from '@playwright/test'

import {
  ama,
  balancesOf,
  debt,
  groceries,
  group,
  kofi,
  settlement,
  taxi,
} from '../../src/test/data'
import { expect, signIn, test } from './fixtures'
import { fillUp, refused, twice } from './longLists'

const g = `/groups/${group.id}`

const pages = {
  Home: '/',
  Notifications: '/notifications',
  Account: '/account',
  'Privacy policy': '/privacy',
  Terms: '/terms',
  'New group': '/groups/new',
  'The tour': '/tour',
  'A group': g,
  Balances: `${g}/balances`,
  People: `${g}/people`,
  Settings: `${g}/settings`,
  'An expense': `${g}/expenses/${groceries.id}`,
  'An expense on hold': `${g}/expenses/${taxi.id}`,
  'Add an expense': `${g}/expenses/new`,
  'A payment': `${g}/settlements/${settlement.id}`,
  'A payment sent twice': `${g}/settlements/${twice.id}`,
  'New proof': `${g}/settlements/${refused.id}/proof`,
  'Paying someone': `${g}/settle?to=${kofi.userId}`,
}

async function open(page: Page, path: string) {
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForLoadState('networkidle')
}

async function expectNoSidewaysScroll(page: Page) {
  // After opening, as the app may have a say in it too.
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await expect(page.locator('html')).toHaveCSS('font-size', '32px')
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  )
  expect(over).toBeLessThanOrEqual(0)
}

test.describe('text twice as large on a phone', () => {
  test.use({ viewport: { width: 390, height: 800 } })

  for (const [name, path] of Object.entries(pages))
    test(`${name} doesn’t scroll sideways`, async ({ page, api }) => {
      fillUp(api)
      if (path.includes('/settle?'))
        api.set({
          [`GET ${g}/balances`]: balancesOf([
            debt(ama, kofi, 1_000_000_000_00),
          ]),
        })
      await signIn(page)
      await open(page, path)
      await expectNoSidewaysScroll(page)
    })

  test('The landing page doesn’t scroll sideways', async ({ page }) => {
    await page.addInitScript(() =>
      sessionStorage.setItem('sessionChecked', 'yes'),
    )
    await open(page, '/')
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
    await expectNoSidewaysScroll(page)
  })
})

/** A browser as on an iPhone, where this is the size of the device's text. */
async function chooseSize(page: Page, size: number, browserSize = 16) {
  await page.addInitScript(
    ([chosen, usual]) => {
      const device = window as unknown as { textSize: number }
      device.textSize = chosen!
      CSS.supports = () => true
      const measure = getComputedStyle
      let isMeasuring = false
      const { setProperty, removeProperty } = CSSStyleDeclaration.prototype
      CSSStyleDeclaration.prototype.setProperty = function (name, value, by) {
        if (value === '-apple-system-body') isMeasuring = true
        else setProperty.call(this, name, value, by)
      }
      CSSStyleDeclaration.prototype.removeProperty = function (name) {
        if (name === 'font') isMeasuring = false
        return removeProperty.call(this, name)
      }
      window.getComputedStyle = (element, pseudo) => {
        const own = document.documentElement
        if (element !== own || (!isMeasuring && own.style.fontSize))
          return measure(element, pseudo)
        const fontSize = `${isMeasuring ? device.textSize : usual}px`
        return { fontSize } as CSSStyleDeclaration
      }
    },
    [size, browserSize],
  )
  await page.addInitScript(() =>
    sessionStorage.setItem('sessionChecked', 'yes'),
  )
}

const rootSize = (page: Page) =>
  page.evaluate(() => document.documentElement.style.fontSize)

for (const [chosen, percent] of [
  [17, 100],
  [14, (100 * 14) / 17],
  [23, (100 * 23) / 17],
  [34, 200],
  [53, 200],
] as const)
  test(`text of ${chosen} px on an iPhone makes the app’s ${Math.round(percent)}%`, async ({
    page,
  }) => {
    await chooseSize(page, chosen)
    await page.goto('/')
    expect(parseFloat(await rootSize(page))).toBeCloseTo(percent, 1)
    if (chosen === 17)
      await expect(page.locator('html')).toHaveCSS('font-size', '16px')
  })

test('follows a size that was changed while away', async ({ page }) => {
  await chooseSize(page, 17)
  await page.goto('/')
  expect(await rootSize(page)).toBe('100%')
  await page.evaluate(() => {
    ;(window as unknown as { textSize: number }).textSize = 34
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(await rootSize(page)).toBe('200%')
})

test('leaves the size alone where it can’t be measured', async ({ page }) => {
  await chooseSize(page, NaN)
  await page.goto('/')
  expect(await rootSize(page)).toBe('')
})

test('leaves the size to a browser that follows the device', async ({
  page,
}) => {
  await chooseSize(page, 34, 32)
  await page.goto('/')
  expect(await rootSize(page)).toBe('')
})

test('leaves the size alone on a computer', async ({ page }) => {
  // Asking Keycloak, which isn't there, can stop the page from loading.
  await page.addInitScript(() =>
    sessionStorage.setItem('sessionChecked', 'yes'),
  )
  await page.goto('/')
  await expect(page.locator('html')).toHaveCSS('font-size', '16px')
  expect(await rootSize(page)).toBe('')
})
