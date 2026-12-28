import type { Page } from '@playwright/test'

import { group } from '../../src/test/data'
import { expect, signIn, test } from './fixtures'

const g = `/groups/${group.id}`
const peopleCode = '**/assets/PeoplePage-*.js'
const homeCode = '**/assets/GroupsPage-*.js'

test.beforeEach(({ page }) => signIn(page))

/** Counts how often the page itself is asked for. */
function countLoads(page: Page) {
  const loads = { count: 0 }
  page.on('request', (request) => {
    if (request.resourceType() === 'document') loads.count += 1
  })
  return loads
}

/** Holds a file back until it's let through, or not. */
async function hold(page: Page, address: string) {
  let decide: (arrives: boolean) => void
  const decided = new Promise<boolean>((resolve) => (decide = resolve))
  await page.route(address, async (route) =>
    (await decided) ? route.continue() : route.abort(),
  )
  return { arrive: () => decide(true), fail: () => decide(false) }
}

async function openGroup(page: Page) {
  await page.goto(g)
  await expect(page.getByRole('link', { name: /Groceries/ })).toBeVisible()
  // Or the files that are missing would count as the app's own.
  await page.waitForLoadState('load')
}

const tab = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name })
const invite = (page: Page) =>
  page.getByRole('heading', { name: 'Invite people' })
const crashed = (page: Page) =>
  page.getByRole('heading', { name: 'Something went wrong' })

test('the page stays until the next one has its code', async ({ page }) => {
  await openGroup(page)
  const code = await hold(page, peopleCode)
  await tab(page, 'People').click()
  await page.waitForTimeout(1000)
  await expect(page.getByRole('link', { name: /Groceries/ })).toBeVisible()
  await expect(page.getByRole('status').getByText(/Loading/)).toHaveCount(0)
  code.arrive()
  await expect(page).toHaveURL(`${g}/people`)
  await expect(invite(page)).toBeVisible()
})

for (const [how, point] of [
  ['pointed at', (page: Page) => tab(page, 'People').hover()],
  ['focused', (page: Page) => tab(page, 'People').focus()],
] as const) {
  test(`a page’s code comes once its link is ${how}`, async ({ page }) => {
    await openGroup(page)
    const asked = page.waitForRequest(peopleCode)
    await point(page)
    await asked
    await expect(page).toHaveURL(g)
  })
}

test('nothing happens when fetching ahead fails', async ({ page }) => {
  await openGroup(page)
  const loads = countLoads(page)
  await page.route(peopleCode, (route) => route.abort())
  const failed = page.waitForEvent('requestfailed')
  await tab(page, 'People').hover()
  await failed
  await page.waitForTimeout(500)
  expect(loads.count).toBe(0)
  await expect(page).toHaveURL(g)
  await expect(page.getByRole('link', { name: /Groceries/ })).toBeVisible()
})

test('loads the app again for a page whose code is gone', async ({ page }) => {
  await openGroup(page)
  const loads = countLoads(page)
  // As after a release: gone until the app is loaded again.
  await page.route(peopleCode, (route) =>
    loads.count ? route.continue() : route.abort(),
  )
  await tab(page, 'People').click()
  await expect(invite(page)).toBeVisible()
  await expect(page).toHaveURL(`${g}/people`)
  expect(loads.count).toBe(1)
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem('reloaded')))
    .toBeNull()
})

test('says so when loading again doesn’t bring the page', async ({ page }) => {
  await openGroup(page)
  const loads = countLoads(page)
  await page.route(peopleCode, (route) => route.abort())
  await tab(page, 'People').click()
  await expect(crashed(page)).toBeVisible()
  await page.waitForTimeout(1000)
  expect(loads.count).toBe(1)

  await page.unroute(peopleCode)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(invite(page)).toBeVisible()
})

test('asks before loading again over a changed form', async ({ page }) => {
  await page.goto('/groups/new')
  const name = page.getByLabel('Group name')
  await expect(name).toBeVisible()
  await page.waitForLoadState('load')
  const code = await hold(page, homeCode)
  await page.getByRole('link', { name: 'Cancel' }).click()
  // Typed while Home was still on its way.
  await name.fill('Road trip')
  const asked = page.waitForEvent('dialog')
  code.fail()
  const dialog = await asked
  expect(dialog.type()).toBe('beforeunload')
  await dialog.dismiss()
  await expect(name).toHaveValue('Road trip')
})
