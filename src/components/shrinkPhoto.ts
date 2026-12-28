import { MOST_BYTES, sayTooBig } from './photos'

/** Up to here a photo sends quickly, and shrinking it would hardly help. */
const SMALL_BYTES = 1024 * 1024
/** Enough to read the small print on a receipt. */
const LONGEST_SIDE = 2000
/** A very tall or wide one keeps this much across, or its text is lost. */
const SHORTEST_SIDE = 1000
/** About what a phone browser can draw. */
const MOST_PIXELS = 16_000_000
const QUALITY = 0.85

/** A photo that was never sent. The message says which one and why. */
export class PhotoRefused extends Error {}

/** Whether a photo is sent as it is, without even opening it. */
export const isSmall = ({ size }: File) => size <= SMALL_BYTES

const shrunk = new WeakMap<File, Promise<File>>()
let last: Promise<unknown> = Promise.resolve()

/**
 * Makes a photo small enough to send, and upright. It does one at a time, as a
 * phone runs out of memory otherwise. The same photo always gives the same
 * file, so a repeated request has the same bytes.
 */
export function shrinkPhoto(photo: File): Promise<File> {
  if (isSmall(photo)) return Promise.resolve(photo)
  const earlier = shrunk.get(photo)
  if (earlier) return earlier
  const result = last.then(() => shrink(photo))
  last = result.catch(() => undefined)
  shrunk.set(photo, result)
  return result
}

async function shrink(photo: File): Promise<File> {
  const fits = photo.size <= MOST_BYTES
  let smaller: Blob | undefined
  try {
    smaller = await redraw(photo, fits)
  } catch {
    if (fits) return photo
    throw new PhotoRefused(
      `Can’t open ${photo.name} to make it smaller. Use a JPEG, PNG or WebP of up to 5 MB.`,
    )
  }
  if (!smaller || (fits && smaller.size >= photo.size)) return photo
  if (smaller.size > MOST_BYTES) throw new PhotoRefused(sayTooBig(photo.name))
  const name = `${photo.name.replace(/\.\w+$/, '')}.jpg`
  return new File([smaller], name, { type: smaller.type })
}

/** How much smaller to draw a photo, 1 being as it is. */
function scaleFor(width: number, height: number): number {
  const fitted = Math.max(
    LONGEST_SIDE / Math.max(width, height),
    SHORTEST_SIDE / Math.min(width, height),
  )
  return Math.min(1, fitted, Math.sqrt(MOST_PIXELS / (width * height)))
}

/** The photo as a JPEG, or nothing when it `fits` and isn't large either. */
async function redraw(photo: File, fits: boolean): Promise<Blob | undefined> {
  const url = URL.createObjectURL(photo)
  const image = new Image()
  const canvas = document.createElement('canvas')
  try {
    image.src = url
    await image.decode()
    // An image, unlike its file, is already turned the way the camera was held.
    const { naturalWidth: width, naturalHeight: height } = image
    const scale = scaleFor(width, height)
    if (scale === 1 && fits) return undefined
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('No canvas')
    // A JPEG can't be see-through, and would turn black there.
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('No photo'))),
        'image/jpeg',
        QUALITY,
      ),
    )
  } finally {
    // Safari otherwise keeps their memory for a while.
    image.src = ''
    canvas.width = canvas.height = 0
    URL.revokeObjectURL(url)
  }
}
