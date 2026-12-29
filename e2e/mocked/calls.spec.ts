import type { Page } from '@playwright/test'

import { group, groceries, settlement } from '../../src/test/data'
import { mockEnv } from '../addresses'
import { expect, signIn, test } from './fixtures'

const g = `/groups/${group.id}`
const api = `${mockEnv.VITE_API_URL}/api/v1`

/** Keeps what the page asks the API for from now on. */
function listCalls(page: Page) {
  const calls: string[] = []
  page.on('request', (request) => {
    if (request.url().startsWith(api) && request.method() !== 'OPTIONS')
      calls.push(request.url().slice(api.length))
  })
  return calls
}

/** Holds back the answers for the account and the group until it's called. */
async function holdBack(page: Page) {
  let arrive = () => {}
  const arrived = new Promise<void>((resolve) => (arrive = resolve))
  for (const address of [`${api}/account`, `${api}${g}`])
    await page.route(address, async (route) => {
      await arrived
      await route.fallback()
    })
  return () => arrive()
}

/** Until nothing more is asked for. */
async function settled(page: Page, calls: string[]) {
  for (let before = -1; before !== calls.length;) {
    before = calls.length
    await page.waitForTimeout(500)
  }
}

// Each page marks what leads to it as read, once it has loaded.
const seen = (about: string) =>
  `/notifications/read-all?groupId=${group.id}&${about}`

for (const { name, path, count, later } of [
  {
    name: 'a group',
    path: g,
    count: 12,
    later: [seen('type=GROUP_ARCHIVED&type=GROUP_REACTIVATED')],
  },
  {
    name: 'its balances',
    path: `${g}/balances`,
    count: 10,
    later: [seen('type=BALANCE_REMINDER')],
  },
  {
    name: 'its people, for an admin',
    path: `${g}/people`,
    count: 11,
    // Only admins may ask, and who is one comes with the group.
    later: [
      `${g}/invites`,
      `${g}/join-requests`,
      seen('type=MEMBER_JOINED&type=MEMBER_LEFT&type=JOIN_REQUESTED'),
    ],
  },
  {
    name: 'an expense',
    path: `${g}/expenses/${groceries.id}`,
    count: 9,
    later: [seen(`resourceId=${groceries.id}`)],
  },
  {
    name: 'a payment',
    path: `${g}/settlements/${settlement.id}`,
    count: 10,
    later: [seen(`resourceId=${settlement.id}`)],
  },
]) {
  test(`${name} asks for everything at once`, async ({ page }) => {
    // The sidebars are open, as on a first visit at this width.
    await signIn(page, {})
    // The first visit waits for the currencies, and saves them.
    await page.goto(g)
    await expect(page.getByRole('link', { name: /Groceries/ })).toBeVisible()

    const arrive = await holdBack(page)
    const calls = listCalls(page)
    await page.goto(path)
    await settled(page, calls)
    const atOnce = [...calls]
    arrive()
    await settled(page, calls)
    expect(calls.slice(atOnce.length).toSorted()).toEqual(later)
    expect(calls, calls.join('\n')).toHaveLength(count)
  })
}

test('connects to the API early, only for someone signed in', async ({
  page,
}) => {
  const early = page.locator('link[rel=preconnect]')
  await page.goto('/')
  await expect(page.getByRole('main')).toBeVisible()
  await expect(early).toHaveCount(0)
  await signIn(page)
  await page.goto(g)
  await expect(early).toHaveAttribute('href', mockEnv.VITE_API_URL)
  await expect(early).toHaveAttribute('crossorigin', 'anonymous')
})
