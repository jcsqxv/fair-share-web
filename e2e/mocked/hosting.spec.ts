import type { Page } from '@playwright/test'

import { groceries, group, kofi, photoBy } from '../../src/test/data'
import { commit } from '../addresses'
import { expect, signIn, test } from './fixtures'

const g = `/groups/${group.id}`
const photos = 'https://*.r2.cloudflarestorage.com/**'

/** Counts how often the page itself is asked for. */
function countLoads(page: Page) {
  const loads = { count: 0 }
  page.on('request', (request) => {
    if (request.resourceType() === 'document') loads.count += 1
  })
  return loads
}

for (const path of [
  '/',
  '/groups/check',
  '/join/aB3_x-9',
  '/auth/callback?code=a',
  '/privacy',
  '/terms',
  '/nowhere',
])
  test(`answers ${path} with the app and its headers`, async ({ request }) => {
    const answer = await request.get(path, { maxRedirects: 0 })
    expect(answer.status()).toBe(200)
    expect(await answer.text()).toContain('<div id="root">')
    const headers = answer.headers()
    expect(headers).toMatchObject({
      'cache-control': 'public, max-age=0, must-revalidate, no-transform',
      'referrer-policy': 'no-referrer',
      'strict-transport-security': 'max-age=31536000',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'x-robots-tag': 'noindex',
    })
    expect(headers['permissions-policy']).toContain('camera=()')
    const policy = headers['content-security-policy']
    expect(policy).toContain("frame-ancestors 'none'")
    expect(policy).toMatch(/script-src 'self'( 'sha256-[\w+/]{43}=')+;/)
    expect(policy).toMatch(/connect-src http:\/\/api\.test http:\/\/\S+;/)
  })

test('keeps files with a hash for a year', async ({ request }) => {
  const page = await (await request.get('/')).text()
  const script = /\/assets\/[^"]+\.js/.exec(page)![0]
  const { 'cache-control': kept } = (await request.get(script)).headers()
  expect(kept).toBe('public, max-age=31536000, immutable')
})

test('says which commit it is', async ({ request }) => {
  expect((await (await request.get('/version.txt')).text()).trim()).toBe(commit)
})

test('answers 404 for a missing file', async ({ request }) => {
  const answer = await request.get('/assets/index-gone.js')
  expect(answer.status()).toBe(404)
  expect(answer.headers()['cache-control']).toBe('no-store')
  expect(await answer.text()).not.toContain('<')
})

test('loads again when the app’s file answers 404', async ({
  page,
  baseURL,
}) => {
  await signIn(page)
  const loads = countLoads(page)
  await page.route(
    '**/assets/*.js',
    (route) => route.continue({ url: `${baseURL}/assets/index-gone.js` }),
    { times: 1 },
  )
  const gone = page.waitForResponse((answer) => answer.status() === 404)
  await page.goto('/')
  await gone
  await expect(page.getByRole('heading', { name: 'Your groups' })).toBeVisible()
  expect(loads.count).toBe(2)
})

test('loads again when a page’s file answers 404', async ({
  page,
  baseURL,
}) => {
  await signIn(page)
  await page.goto(g)
  await expect(page.getByRole('link', { name: /Groceries/ })).toBeVisible()
  await page.waitForLoadState('load')
  const loads = countLoads(page)
  await page.route('**/assets/PeoplePage-*.js', (route) =>
    loads.count
      ? route.continue()
      : route.continue({ url: `${baseURL}/assets/PeoplePage-gone.js` }),
  )
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'People' })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Invite people' }),
  ).toBeVisible()
  expect(loads.count).toBe(1)
})

test('shows a photo from the storage', async ({ page, api }) => {
  await signIn(page)
  api.set({
    [`GET ${g}/expenses/${groceries.id}`]: {
      ...groceries,
      photos: [photoBy(kofi, 'receipt')],
    },
  })
  await page.route(photos, (route) =>
    route.fulfill({ path: 'public/icon-192.png' }),
  )
  await page.goto(`${g}/expenses/${groceries.id}`)
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.images].some(
          ({ src, naturalWidth }) =>
            src.includes('.r2.cloudflarestorage.com/') && naturalWidth > 0,
        ),
      ),
    )
    .toBe(true)
})

// Every other test counts on the same list being empty.
test('notices what the policy blocks', async ({ page, api }) => {
  // Asking Keycloak, which isn't there, can stop the page from loading.
  await page.addInitScript(() =>
    sessionStorage.setItem('sessionChecked', 'yes'),
  )
  await page.goto('/')
  await page.evaluate(() => {
    const script = document.createElement('script')
    script.textContent = 'window.ran = true'
    document.head.append(script)
    new Image().src = 'https://elsewhere.test/picture.png'
    fetch('https://elsewhere.test/').catch(() => undefined)
  })
  await expect.poll(() => api.blocked.length).toBe(3)
  const blocked = api.blocked.splice(0).join('\n')
  for (const rule of ['script-src', 'img-src', 'connect-src'])
    expect(blocked).toContain(rule)
  expect(await page.evaluate(() => 'ran' in window)).toBe(false)
})
