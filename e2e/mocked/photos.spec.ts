import { writeFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'

import {
  ama,
  balancesOf,
  debt,
  groceries,
  group,
  kofi,
  pageOf,
  settlement,
} from '../../src/test/data'
import { expect, signIn, test } from './fixtures'

const g = `/groups/${group.id}`

test.beforeEach(async ({ page }) => {
  await signIn(page)
  // Playwright can't read the files in a request, so this keeps them.
  await page.addInitScript(() => {
    const sent: File[] = []
    Object.assign(window, { sent })
    const append = FormData.prototype.append
    FormData.prototype.append = function (name: string, value: unknown) {
      if (value instanceof File) sent.push(value)
      append.call(this, name, value as Blob)
    }
  })
})

/** Draws a photo: blue on its left, and as hard to compress as a real one. */
async function draw(page: Page, type: 'image/jpeg' | 'image/png', size: Size) {
  const base64 = await page.evaluate(
    async ([type, { width, height }]) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')!
      const image = context.createImageData(width, height)
      for (let at = 0; at < image.data.length; at += 4) {
        const isLeft = (at / 4) % width < width / 4
        const noise = Math.random() * 120
        image.data[at] = isLeft ? noise : 255 - noise
        image.data[at + 1] = noise
        image.data[at + 2] = isLeft ? 255 - noise : noise
        // The left of a PNG is see-through.
        image.data[at + 3] = isLeft && type === 'image/png' ? 0 : 255
      }
      context.putImageData(image, 0, 0)
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, type, 1),
      )
      return new Promise<string>((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result).split(',')[1]!)
        reader.readAsDataURL(blob!)
      })
    },
    [type, size] as const,
  )
  return Buffer.from(base64, 'base64')
}
type Size = { width: number; height: number }

/** Says, as a phone held upright does, that its top is on the left. */
const heldUpright = (jpeg: Buffer) =>
  Buffer.concat([
    jpeg.subarray(0, 2),
    Buffer.from('ffe10022', 'hex'),
    Buffer.from('Exif\0\0MM\0*\0\0\0\x08', 'latin1'),
    Buffer.from('0001' + '0112' + '0003' + '00000001' + '00060000', 'hex'),
    Buffer.from('00000000', 'hex'),
    jpeg.subarray(2),
  ])

/** What was sent, with the colour near the middle of its top and left edges. */
const readSent = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      (window as unknown as { sent: File[] }).sent.map(async (file) => {
        const image = new Image()
        image.src = URL.createObjectURL(file)
        await image.decode()
        const canvas = document.createElement('canvas')
        const { naturalWidth: width, naturalHeight: height } = image
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext('2d')!
        context.drawImage(image, 0, 0)
        const colour = (x: number, y: number) => {
          const { data } = context.getImageData(x, y, 40, 40)
          const mean = (part: number) =>
            data.filter((_, at) => at % 4 === part).reduce((a, b) => a + b, 0) /
            1600
          const [red, green, blue] = [mean(0), mean(1), mean(2)]
          if (Math.min(red, green, blue) > 240) return 'white'
          return red > blue ? 'red' : 'blue'
        }
        return {
          name: file.name,
          type: file.type,
          isUnder5Mb: file.size < 5 * 1024 * 1024,
          width,
          height,
          top: colour(width / 2, 10),
          left: colour(10, height / 2),
        }
      }),
    ),
  )

test('shrinks five large photos, and turns them upright', async ({
  page,
  api,
}, testInfo) => {
  test.slow()
  const url = `${g}/expenses/${groceries.id}`
  api.set({ [`POST ${url}/photos`]: groceries, [`PUT ${url}`]: groceries })
  await page.goto(`${url}/edit`)
  const buffer = heldUpright(
    await draw(page, 'image/jpeg', { width: 4000, height: 3000 }),
  )
  expect(buffer.length).toBeGreaterThan(12_000_000)

  await page.getByRole('button', { name: /^Photos/ }).click()
  const names = ['1', '2', '3', '4', '5']
  // Playwright takes only 50 MB at once, unless they are real files.
  const paths = names.map((name) => testInfo.outputPath(`${name}.jpg`))
  await Promise.all(paths.map((path) => writeFile(path, buffer)))
  await page.getByLabel('Add photos').setInputFiles(paths)
  await expect(page.getByText('Making it smaller…').first()).toBeVisible()
  // The page goes on working meanwhile, and saving waits for the photos.
  await page.getByLabel('What for?').fill('Groceries and more')
  await page.getByRole('button', { name: 'Save changes' }).click()

  const isPhoto = (sent: string) => sent === `POST ${url}/photos`
  await expect
    .poll(() => api.sent.filter(isPhoto).length, { timeout: 60_000 })
    .toBe(5)
  expect(await readSent(page)).toEqual(
    names.map((name) => ({
      name: `${name}.jpg`,
      type: 'image/jpeg',
      isUnder5Mb: true,
      width: 1500,
      height: 2000,
      top: 'blue',
      left: 'red',
    })),
  )
})

test('gives a see-through photo of a payment a white background', async ({
  page,
  api,
}) => {
  api.set({
    [`GET ${g}/balances`]: balancesOf([debt(ama, kofi, 6240)]),
    [`GET ${g}/settlements`]: pageOf([]),
    [`POST ${g}/settlements`]: settlement,
  })
  await page.goto(`${g}/settle?to=${kofi.userId}`)
  const buffer = await draw(page, 'image/png', { width: 2400, height: 1600 })
  await page
    .getByLabel('Add a photo')
    .setInputFiles({ name: 'transfer.png', mimeType: 'image/png', buffer })
  await page.getByRole('button', { name: 'Record payment' }).click()
  await expect.poll(() => api.sent).toContain(`POST ${g}/settlements`)
  expect(await readSent(page)).toMatchObject([
    { name: 'transfer.jpg', width: 2000, height: 1333, left: 'white' },
  ])
})
