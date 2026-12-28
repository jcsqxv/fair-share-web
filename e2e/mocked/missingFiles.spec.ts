import type { Page } from '@playwright/test'

import { expect, signIn, test } from './fixtures'

const script = '**/assets/*.js'
const styles = '**/assets/*.css'

/** Counts how often the page itself is asked for. */
function countLoads(page: Page) {
  const loads = { count: 0 }
  page.on('request', (request) => {
    if (request.resourceType() === 'document') loads.count += 1
  })
  return loads
}

const crashed = (page: Page) =>
  page.getByRole('heading', { name: 'Something went wrong' })

const marked = (page: Page) =>
  page.evaluate(() => sessionStorage.getItem('reloaded'))

test('loads again by itself when the app’s file is gone', async ({ page }) => {
  await signIn(page)
  const loads = countLoads(page)
  await page.route(script, (route) => route.abort(), { times: 1 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Your groups' })).toBeVisible()
  expect(loads.count).toBe(2)
  // So that it may do the same after the next release.
  await expect.poll(() => marked(page)).toBeNull()
})

test('says so when loading again doesn’t help', async ({ page }) => {
  await signIn(page)
  const loads = countLoads(page)
  await page.route(script, (route) => route.abort())
  await page.goto('/')
  await expect(crashed(page)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Go to Home' })).toBeVisible()
  expect(loads.count).toBe(2)

  await page.unroute(script)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: 'Your groups' })).toBeVisible()
})

test('loads only once again for a missing style sheet', async ({ page }) => {
  await signIn(page)
  const loads = countLoads(page)
  await page.route(styles, (route) => route.abort())
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Your groups' })).toBeVisible()
  await page.waitForLoadState('load')
  expect(loads.count).toBe(2)
})
