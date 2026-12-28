import type { Page } from '@playwright/test'

import { group } from '../../src/test/data'
import { expect, signIn, test } from './fixtures'

const g = `/groups/${group.id}`

test.beforeEach(({ page }) => signIn(page))

/** Makes a movement long enough to look at the middle of it. */
const slowDown = (page: Page) =>
  page.addStyleTag({
    content: `::view-transition-group(*),
      ::view-transition-old(*),
      ::view-transition-new(*) { animation-duration: 4s !important }`,
  })

const tab = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name })

/** How many dark pixels a picture has, such as those of letters. */
const inkIn = (page: Page, picture: Buffer) =>
  page.evaluate(async (data) => {
    const image = new Image()
    // As the app's own pictures come, which its content policy allows.
    const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0))
    image.src = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
    await image.decode()
    const { width, height } = image
    const canvas = Object.assign(document.createElement('canvas'), {
      width,
      height,
    })
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    const { data: pixels } = context.getImageData(0, 0, width, height)
    return pixels.filter((red, index) => index % 4 === 0 && red < 100).length
  }, picture.toString('base64'))

test('what stays on the page shows while the rest moves', async ({ page }) => {
  await page.goto(g)
  await expect(page.getByRole('link', { name: /Groceries/ })).toBeVisible()
  await slowDown(page)
  const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!
  const before = await page.screenshot({ clip: title })
  await tab(page, 'People').click()
  await expect(page).toHaveURL(`${g}/people`)
  await page.waitForTimeout(1500)
  const during = await page.screenshot({ clip: title })
  const ink = await inkIn(page, before)
  expect(ink).toBeGreaterThan(100)
  expect(await inkIn(page, during)).toBeGreaterThan(ink * 0.9)
})

test('a press while a page moves reaches the page', async ({ page }) => {
  await page.goto(g)
  await slowDown(page)
  await expect(tab(page, 'Settings')).toBeVisible()
  const { x, y, width, height } = (await tab(page, 'Settings').boundingBox())!
  await tab(page, 'People').click()
  await expect(page).toHaveURL(`${g}/people`)
  await page.waitForTimeout(300)
  await page.mouse.click(x + width / 2, y + height / 2)
  await expect(page).toHaveURL(`${g}/settings`, { timeout: 2000 })
  await expect(page.getByLabel('Name')).toBeVisible()
})

test('Back returns to where the person was', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /^Flat 4B/ }).click()
  await expect(page).toHaveURL(g)
  await page.getByRole('main').getByRole('link', { name: /Taxi/ }).hover()
  const before = await page.evaluate(() => scrollY)
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Your groups' })).toBeVisible()
  await page.goForward()
  await expect(page.getByRole('heading', { name: 'Flat 4B' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(before)
})

test('nothing moves for someone who asked for that', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('link', { name: /^Flat 4B/ }).click()
  await expect(page).toHaveURL(g)
  // Placeholders may still fade in, and colours change.
  const moving = await page.evaluate(() =>
    document.getAnimations().flatMap(({ effect }) => {
      const time = Number(effect?.getComputedTiming().duration)
      const frames = (effect as KeyframeEffect).getKeyframes()
      const moves = frames.some((frame) =>
        Object.keys(frame).some((name) =>
          /transform|translate|scale|rotate|width|height/.test(name),
        ),
      )
      return time > 1 && moves ? [JSON.stringify(frames)] : []
    }),
  )
  expect(moving).toEqual([])
})
