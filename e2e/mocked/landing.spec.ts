import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'

test.beforeEach(async ({ page }) => {
  // It asks Keycloak once whether the person is signed in there.
  await page.addInitScript(() =>
    sessionStorage.setItem('sessionChecked', 'yes'),
  )
})

async function open(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

const landing = (page: Page) => page.locator('.lp')
const next = (page: Page) => page.locator('.lp-way button')
const heading = (page: Page, name: string) =>
  page.getByRole('heading', { name, exact: true })
/** Where a step's words can be seen: in the window, and not faded out. */
async function shows(page: Page, name: string) {
  await expect(heading(page, name)).toBeInViewport()
  await expect(
    page.locator('.lp-text', { has: heading(page, name) }),
  ).toHaveCSS('opacity', '1')
}

test('the arrow leads through the story to what follows', async ({ page }) => {
  await open(page)
  await expect(landing(page)).toHaveAttribute('data-mode', 'staged')
  for (const [label, title] of [
    ['See how it works', 'Make a group'],
    ['Next: add what each person paid', 'Add what each person paid'],
    ['Next: see who owes whom', 'See who owes whom'],
    ['Next: pay each other back', 'Pay each other back'],
  ] as const) {
    await expect(next(page)).toHaveText(label)
    await next(page).click()
    await shows(page, title)
  }
  await expect(next(page)).toHaveText('Next: Kofi’s payment arrives')
  await next(page).click()
  await expect(page.locator('.lp-now')).toHaveCSS('opacity', '1')
  await expect(page.locator('.lp-was')).toHaveCSS('opacity', '0')
  await expect(next(page)).toHaveText('Next: your money and your privacy')
  await next(page).click()
  await expect(
    heading(page, 'FairShare never moves your money'),
  ).toBeInViewport()
})

test('the keys scroll, and Tab reaches only what shows', async ({ page }) => {
  await open(page)
  await expect(landing(page)).toHaveAttribute('data-mode', 'staged')
  await page.keyboard.press('End')
  await expect(heading(page, 'Start with one group')).toBeInViewport()
  await page.keyboard.press('Home')
  await shows(page, 'Share costs. End up square.')
  const reached: string[] = []
  // Buttons only: Safari passes links by.
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab')
    reached.push(
      await page.evaluate(() => document.activeElement!.textContent!.trim()),
    )
  }
  expect(reached).toEqual([
    'Sign in',
    'Create account',
    'See how it works',
    'Create account',
  ])
})

test('going to words that are waiting shows their step', async ({ page }) => {
  await open(page)
  await expect(landing(page)).toHaveAttribute('data-mode', 'staged')
  // As finding in the page, a screen reader and an anchor do.
  await heading(page, 'See who owes whom').evaluate((element) =>
    element.scrollIntoView(),
  )
  await shows(page, 'See who owes whom')
  await page.evaluate(() => (location.hash = 'how-it-works'))
  await shows(page, 'Make a group')
})

test('keeps the place when the window changes, and on Back', async ({
  page,
}) => {
  await open(page)
  await next(page).click()
  await shows(page, 'Make a group')
  await next(page).click()
  await shows(page, 'Add what each person paid')
  await page.setViewportSize({ width: 1600, height: 700 })
  await shows(page, 'Add what each person paid')
  await page.setViewportSize({ width: 640, height: 400 })
  await expect(landing(page)).toHaveAttribute('data-mode', 'flow')
  await expect(heading(page, 'Add what each person paid')).toBeInViewport()
  await page.setViewportSize({ width: 1280, height: 800 })
  await shows(page, 'Add what each person paid')

  await heading(page, 'Start with one group').scrollIntoViewIfNeeded()
  await page.getByRole('link', { name: 'Terms' }).scrollIntoViewIfNeeded()
  const before = await page.evaluate(() => scrollY)
  await page.getByRole('link', { name: 'Terms' }).click()
  await expect(heading(page, 'Terms')).toBeVisible()
  await page.goBack()
  await expect
    .poll(() => page.evaluate((y) => Math.abs(scrollY - y), before))
    .toBeLessThan(3)
})

test('is complete and still with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await expect(landing(page)).not.toHaveAttribute('data-mode')
  await expect(page.locator('.lp-now')).toHaveCSS('opacity', '1')
  for (const tile of await page.locator('[data-tile]').all()) {
    await expect(tile).toHaveCSS('opacity', /^[01]$/)
    await expect(tile).toHaveCSS('clip-path', 'none')
  }
  await expect(page.locator('[data-to="450"]')).toHaveText('450')
})

test('on a phone the parts appear as they are reached', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await open(page)
  await expect(landing(page)).toHaveAttribute('data-mode', 'flow')
  const square = page.locator('.lp-now')
  await expect(square).toHaveCSS('opacity', '0')
  await page.getByRole('button', { name: 'See how it works' }).click()
  await expect(heading(page, 'Make a group')).toBeInViewport()
  await heading(page, 'Pay each other back').evaluate((element) =>
    element.scrollIntoView(),
  )
  await expect(square).toHaveCSS('opacity', '1')
})

test('shares one place only where everything fits', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 })
  await open(page)
  await expect(landing(page)).toHaveAttribute('data-mode', 'staged')
  await expect(next(page)).toBeInViewport({ ratio: 1 })
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  await expect(landing(page)).toHaveAttribute('data-mode', 'flow')
})

test('turns the shapes once when nothing happens', async ({ page }) => {
  await open(page)
  const quarter = page.locator('.lp-you .lp-shape path').first()
  await expect(quarter).toHaveCSS('rotate', '90deg', { timeout: 8000 })
  await page.waitForTimeout(3000)
  await expect(quarter).toHaveCSS('rotate', '90deg')
})
