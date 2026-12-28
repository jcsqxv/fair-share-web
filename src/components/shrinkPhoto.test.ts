import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { PhotoRefused, shrinkPhoto } from './shrinkPhoto'

const MB = 1024 * 1024
const photo = (size: number, name = 'receipt.png', type = 'image/png') =>
  new File([new Uint8Array(size)], name, { type })

// jsdom can't open or draw images. A test in real browsers covers that.
let side = { width: 4000, height: 3000 }
let made = MB / 2
let opened = 0
let atOnce = 0
let canvases: { width: number; height: number }[] = []

beforeEach(() => {
  side = { width: 4000, height: 3000 }
  made = MB / 2
  opened = atOnce = 0
  canvases = []
  let open = 0
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:photo')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {
    open--
  })
  vi.stubGlobal(
    'Image',
    class {
      src = ''
      naturalWidth = side.width
      naturalHeight = side.height
      async decode() {
        opened++
        atOnce = Math.max(atOnce, ++open)
        await new Promise((resolve) => setTimeout(resolve))
        if (side.width === 0) throw new Error('Can’t open it')
      }
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    fillRect: () => undefined,
    drawImage: () => undefined,
  } as unknown as null)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    done,
    type,
  ) {
    canvases.push({ width: this.width, height: this.height })
    done(new Blob([new Uint8Array(made)], { type: type ?? '' }))
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('makes a large photo a JPEG of at most 2,000 pixels', async () => {
  const sent = await shrinkPhoto(photo(12 * MB, 'my.receipt.png'))
  expect(canvases).toEqual([{ width: 2000, height: 1500 }])
  expect(sent).toMatchObject({
    name: 'my.receipt.jpg',
    type: 'image/jpeg',
    size: made,
  })
})

it('goes by the longest side', async () => {
  side = { width: 3000, height: 4000 }
  await shrinkPhoto(photo(3 * MB))
  expect(canvases).toEqual([{ width: 1500, height: 2000 }])
})

it.each([
  ['a tall screenshot', [1080, 9000], [1000, 8333]],
  ['a wide one', [9000, 1080], [8333, 1000]],
  // What was narrower already stays as it is.
  ['a narrow one', [800, 6000], [800, 6000]],
  // Or a phone couldn't draw it.
  ['a very long one', [2000, 40_000], [894, 17_889]],
])('keeps %s readable', async (_, [width, height], [across, down]) => {
  side = { width: width!, height: height! }
  await shrinkPhoto(photo(6 * MB))
  expect(canvases).toEqual([{ width: across, height: down }])
})

it('leaves a small file alone, without opening it', async () => {
  const small = photo(MB)
  expect(await shrinkPhoto(small)).toBe(small)
  expect(opened).toBe(0)
})

it('leaves one alone that has few pixels and isn’t too big', async () => {
  side = { width: 2000, height: 1000 }
  const small = photo(3 * MB)
  expect(await shrinkPhoto(small)).toBe(small)
  expect(canvases).toEqual([])
})

it('keeps the size in pixels when only the file is too big', async () => {
  side = { width: 1800, height: 1000 }
  const sent = await shrinkPhoto(photo(6 * MB))
  expect(canvases).toEqual([side])
  expect(sent.size).toBe(made)
})

it('sends the original when that is smaller after all', async () => {
  made = 3 * MB
  const original = photo(2 * MB)
  expect(await shrinkPhoto(original)).toBe(original)
})

it('refuses one that is still too big', async () => {
  made = 5 * MB + 1
  const result = shrinkPhoto(photo(12 * MB))
  await expect(result).rejects.toBeInstanceOf(PhotoRefused)
  await expect(result).rejects.toThrow('receipt.png is too big.')
})

it('sends one it can’t open if the API would take it', async () => {
  side = { width: 0, height: 0 }
  const original = photo(5 * MB)
  expect(await shrinkPhoto(original)).toBe(original)
  await expect(shrinkPhoto(photo(5 * MB + 1))).rejects.toThrow(
    'Can’t open receipt.png to make it smaller.',
  )
})

it('does one at a time, and goes on after one it can’t use', async () => {
  made = 5 * MB + 1
  const first = shrinkPhoto(photo(12 * MB))
  const others = [1, 2, 3, 4].map(() => shrinkPhoto(photo(2 * MB)))
  await expect(first).rejects.toThrow('too big')
  await Promise.all(others)
  expect(opened).toBe(5)
  expect(atOnce).toBe(1)
})

it('gives the same file for the same photo', async () => {
  const large = photo(12 * MB)
  const [first, second] = await Promise.all([
    shrinkPhoto(large),
    shrinkPhoto(large),
  ])
  expect(second).toBe(first)
  expect(await shrinkPhoto(large)).toBe(first)
  expect(opened).toBe(1)
})
