import type { Page } from '@playwright/test'

import * as data from '../../src/test/data'
import { g, pages, setUp } from './everyPage'
import { expect, signIn, test } from './fixtures'

/** Their forms show what is checked before it is sent. */
const forms = new Set([
  'Editing one on hold',
  'Add an expense',
  'Edit an expense',
  'New proof',
  'Settle up',
  'Paying someone',
  'Edit a recurring expense',
])

/** Every amount in the shared data, as the app would write it. */
const amounts = (() => {
  const found = new Set<string>()
  const seen = new Set<unknown>()
  const look = (value: unknown) => {
    if (typeof value !== 'object' || value === null || seen.has(value)) return
    seen.add(value)
    for (const [key, one] of Object.entries(value)) {
      if (
        typeof one === 'number' &&
        Math.abs(one) >= 1000 &&
        /amount|balance|total|paid|share|sent|received|owe/i.test(key)
      ) {
        const whole = Math.trunc(Math.abs(one) / 100).toLocaleString('en-GB')
        found.add(whole)
      }
      look(one)
    }
  }
  look(data)
  return [...found]
})()

/**
 * What a page shows, says or keeps in a tip that could be an amount, and the
 * asterisks that a screen reader would read out as such.
 */
function findAmounts(page: Page, isForm: boolean) {
  return page.evaluate(
    ({ amounts, isForm }) => {
      const alone = amounts.map(
        // Not "30 days", which is a length of time.
        (one) => new RegExp(`(^|[^\\d.,:])${one}(?! days)($|[^\\d.,:%])`),
      )
      const isAmount = (text: string) =>
        /\d\.\d{2}(?!\d)/.test(text) ||
        /\b[A-Z]{3}\s?[−+-]?\d/.test(text) ||
        alone.some((one) => one.test(text))
      const isSkipped = (element: Element) =>
        element.closest(
          `script, style, input, textarea, select, svg${isForm ? ', main form' : ''}`,
        ) !== null
      const found: string[] = []
      if (isAmount(document.title)) found.push(`title: ${document.title}`)
      for (const element of document.querySelectorAll('body *')) {
        if (isSkipped(element)) continue
        for (const name of [
          'data-tip',
          'title',
          'alt',
          'aria-label',
          'aria-description',
          'aria-valuetext',
        ]) {
          const text = element.getAttribute(name)
          if (text && (isAmount(text) || text.includes('**')))
            found.push(`${name}: ${text}`)
        }
        for (const node of element.childNodes) {
          const text =
            node.nodeType === Node.TEXT_NODE ? node.textContent : null
          if (!text) continue
          if (isAmount(text)) found.push(`text: ${text}`)
          if (!text.includes('**')) continue
          if (!element.closest('[aria-hidden=true]'))
            found.push(`read out: ${element.outerHTML.slice(0, 200)}`)
        }
      }
      // Sentences that are put together from several pieces.
      const whole = document.body.cloneNode(true) as HTMLElement
      for (const element of whole.querySelectorAll(
        `script, style, input, textarea, select, svg${isForm ? ', main form' : ''}`,
      ))
        element.remove()
      const joined = whole.textContent ?? ''
      const sentence = /\b[A-Z]{3}\s[−+-]?\d[\d,.]*/.exec(joined)
      if (sentence) found.push(`joined: ${sentence[0]}`)
      return found
    },
    { amounts, isForm },
  )
}

const notifications = [
  data.notification('SETTLEMENT_INITIATED', 'Kofi says GHS 50.00 is paid', {
    resourceType: 'SETTLEMENT',
    resourceId: data.settlement.id,
  }),
  data.notification('BALANCE_REMINDER', 'You owe GHS 1,200.00 in Flat 4B', {
    body: 'Pay when you can.',
  }),
  data.notification('EXPENSE_ADDED', 'Kofi added Electricity', {
    body: 'GHS 1,200.00',
  }),
]

// What was done, with every way an amount is in it.
const done = [
  data.activity('EXPENSE_CREATED', data.kofi, {
    after: { title: 'Electricity', amount: 120_000, currency: 'GHS' },
  }),
  data.activity('EXPENSE_UPDATED', data.esi, {
    before: { title: 'Taxi', groupAmount: 6000, originalAmount: 6000 },
    after: { title: 'Taxi', groupAmount: 9000, originalAmount: 9000 },
  }),
  data.activity('EXPENSE_OBJECTED', data.ama, {
    after: { title: 'Taxi', onHold: 3000, reason: 'I walked.' },
  }),
]

test.beforeEach(({ api }) => {
  setUp(api)
  api.set({
    'GET /notifications': data.pageOf(notifications),
    [`GET ${g}/audit-logs`]: data.pageOf(done),
  })
})

async function open(page: Page, path: string) {
  await page.goto(path)
  // A section of the account has its title only for screen readers on a phone.
  await expect(page.getByRole('heading', { level: 1 })).toBeAttached()
  await page.waitForLoadState('networkidle')
}

for (const [name, path] of Object.entries(pages)) {
  // Neither has the bar with the eye, or an amount. The tour shows made-up ones,
  // as the landing page does.
  if (/^(Unsubscribed|Not found|The tour)/.test(name)) continue
  test(`${name} shows no amount while they are hidden`, async ({ page }) => {
    const beside = path.startsWith(g) ? { isRightOpen: true } : {}
    await signIn(page, beside)
    await open(page, path)
    const eye = page.getByRole('button', { name: 'Hide amounts' })
    // On the page as it stands, so that everything has to change with it.
    await eye.click()
    const show = page.getByRole('button', { name: 'Show amounts' })
    await expect(show).toBeVisible()
    const isForm = forms.has(name)
    expect(await findAmounts(page, isForm)).toEqual([])

    // And from the start, on a phone too.
    await open(page, path)
    await expect(show).toBeVisible()
    expect(await findAmounts(page, isForm)).toEqual([])
    await page.setViewportSize({ width: 390, height: 800 })
    await open(page, path)
    expect(await findAmounts(page, isForm)).toEqual([])
  })
}

test('the balances beside a group, and the bell, show none', async ({
  page,
}) => {
  await signIn(page, { isRightOpen: true, shows: 'balances' })
  await open(page, g)
  await page.getByRole('button', { name: 'Hide amounts' }).click()
  await page.getByRole('button', { name: /^Notifications/ }).click()
  await expect(
    page.getByRole('link', { name: /Kofi says GHS hidden is paid/ }),
  ).toBeVisible()
  expect(await findAmounts(page, false)).toEqual([])
})

test('no line gets taller or shorter', async ({ page }) => {
  // Every line with an amount, in blocks, lists and the sidebar.
  const heights = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('.whitespace-nowrap, main li, aside li')]
        .filter((line) => line.getClientRects().length > 0)
        .map((line) => line.getBoundingClientRect().height),
    )
  await signIn(page, { isRightOpen: true, shows: 'balances' })
  await open(page, `${g}/balances`)
  const before = await heights()
  expect(before.length).toBeGreaterThanOrEqual(5)
  await page.getByRole('button', { name: 'Hide amounts' }).click()
  await expect(page.getByText('****').first()).toBeVisible()
  expect(await heights()).toEqual(before)
})

test('no amount is drawn before the choice is known', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('hide-amounts', 'yes')
    // Everything that is ever put on the page, however briefly.
    const seen: string[] = []
    Object.assign(window, { seen })
    new MutationObserver(() => {
      const text = document.body?.textContent ?? ''
      const found = /[A-Z]{3}\s?\d|\d\.\d{2}/.exec(text)
      if (found) seen.push(found[0])
    }).observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
    })
  })
  await signIn(page, {})
  await open(page, g)
  expect(await page.evaluate(() => Reflect.get(window, 'seen'))).toEqual([])
})

test('hiding in one tab hides in the others at once', async ({
  page,
  context,
  api,
}) => {
  await signIn(page)
  await open(page, g)
  const other = await context.newPage()
  await api.listen(other)
  await signIn(other)
  await open(other, g)
  await page.getByRole('button', { name: 'Hide amounts' }).click()
  await expect(
    other.getByRole('button', { name: 'Show amounts' }),
  ).toBeVisible()
  expect(await findAmounts(other, false)).toEqual([])
})
