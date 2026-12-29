import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

import { ama, esi, groceries, group, kofi, pageOf } from '../../src/test/data'
import { expect, signIn, test } from './fixtures'
import { fillUp } from './longLists'

const g = `/groups/${group.id}`
const expense = `${g}/expenses/${groceries.id}`

/** What sends a message, by the page it's on. */
const places = {
  'an expense': [expense, 'Share'],
  'someone who owes': [`${g}/balances`, /Ask .+ to pay$/],
} as const

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('main').getByRole('button', { name }).first()

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
}

/** Nothing scrolls sideways, in the page or in the dialog, which is inside. */
async function expectFits(page: Page, at: string) {
  const over = await page.evaluate(() => {
    const dialog = document.querySelector('[role=dialog]')!
    const { left, right, top, bottom } = dialog.getBoundingClientRect()
    return {
      page: document.documentElement.scrollWidth > innerWidth,
      inside: dialog.scrollWidth > dialog.clientWidth,
      outside:
        left < 0 || right > innerWidth || top < 0 || bottom > innerHeight,
    }
  })
  expect(over, at).toEqual({ page: false, inside: false, outside: false })
}

for (const [name, [path, opens]] of Object.entries(places)) {
  for (const colorScheme of ['light', 'dark'] as const)
    test(`the message about ${name} is accessible, ${colorScheme}`, async ({
      page,
    }) => {
      await signIn(page)
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      await page.goto(path)
      await button(page, opens).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await expectAccessible(page)
      await page.setViewportSize({ width: 390, height: 800 })
      await expectAccessible(page)
    })

  test(`the message about ${name} fits with long names and large text`, async ({
    page,
    api,
  }) => {
    fillUp(api)
    // Or there would be nobody left to ask.
    api.set({ [`GET ${g}/settlements`]: pageOf([]) })
    await signIn(page)
    await page.goto(path)
    await button(page, opens).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    for (const width of [2560, 1920, 1280, 640, 390, 320]) {
      await page.setViewportSize({ width, height: 800 })
      await expectFits(page, `at ${width}`)
    }
    await page.setViewportSize({ width: 390, height: 800 })
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%'
    })
    await expectFits(page, 'with large text')
  })
}

test('asks with the keyboard, and copies the whole message', async ({
  page,
  api,
}) => {
  api.set({
    [`GET ${g}`]: {
      ...group,
      name: 'R&D #4',
      members: [ama, kofi, { ...esi, phoneNumber: '+233205550178' }],
    },
  })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (text: string) => {
          document.body.dataset.copied = text
          return Promise.resolve()
        },
      },
    })
  })
  await signIn(page)
  await page.goto(`${g}/balances`)
  const ask = page.getByRole('button', {
    name: 'Esi owes you GHS 90 Ask Esi to pay',
  })
  await ask.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Ask Esi to pay' })
  const copy = dialog.getByRole('button', { name: 'Copy message' })
  await expect(copy).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog.getByText('Message copied')).toBeAttached()
  const link = `${new URL(page.url()).origin}${g}/settle?to=${ama.userId}`
  const message = `Hi Esi, you owe me GHS 90.00 in R&D #4. You can see it and pay me back here: ${link}`
  await expect(page.locator('body')).toHaveAttribute('data-copied', message)

  const whatsApp = await dialog
    .getByRole('link', { name: /^Open WhatsApp/ })
    .getAttribute('href')
  expect(whatsApp).toBe(
    `https://wa.me/233205550178?text=${encodeURIComponent(message)}`,
  )
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(ask).toBeFocused()
  expect(api.sent).toEqual([])
})

test('takes the whole message when it’s selected', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
  })
  await signIn(page)
  await page.goto(expense)
  await button(page, 'Share').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Copy message' }).click()
  await expect(dialog.getByText(/^Couldn’t copy it/)).toBeVisible()
  const selected = await page.evaluate(() => String(getSelection()))
  expect(selected.replaceAll(/\s+/g, ' ').trim()).toBe(
    `Groceries, GHS 300.00, in Flat 4B. Ama paid. See your share on FairShare: ${page.url()}`,
  )
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 800 }, hasTouch: true })

  test('opens its own share menu at once', async ({ page }) => {
    await page.addInitScript(() => {
      const { matchMedia } = window
      window.matchMedia = (media) =>
        matchMedia.call(window, media.replace('(pointer: coarse)', 'all'))
      Object.assign(navigator, {
        canShare: () => true,
        share: ({ text }: ShareData) => {
          document.body.dataset.shared = text
          return Promise.reject(new DOMException('', 'AbortError'))
        },
      })
    })
    await signIn(page)
    await page.goto(expense)
    await button(page, 'Share').tap()
    await expect(page.locator('body')).toHaveAttribute(
      'data-shared',
      /^Groceries, GHS 300\.00, .+\/expenses\/groceries$/,
    )
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('alert')).toHaveCount(0)
  })
})
