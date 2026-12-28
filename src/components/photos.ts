/** The types of photo the API takes. */
export const photoTypes = ['image/jpeg', 'image/png', 'image/webp']

/** The API refuses a photo that is bigger. */
export const MOST_BYTES = 5 * 1024 * 1024

/** How many photos an expense can have. */
export const MOST_PHOTOS = 5

export const sayTooBig = (name: string) =>
  `${name} is too big. Use a JPEG, PNG or WebP of up to 5 MB.`

/**
 * Why a file isn't a photo the API takes, or nothing when it is. A big one is
 * fine, as it's made smaller before it's sent.
 */
export function refusePhoto({ name, type, size }: File): string | undefined {
  return !photoTypes.includes(type) || size === 0
    ? `Can’t use ${name}. Use a JPEG, PNG or WebP photo.`
    : undefined
}

/**
 * The files that can be added to `count` photos, and why others can't. With too
 * many it takes none, as it can't know which ones matter.
 */
export function pickPhotos(files: readonly File[], count: number) {
  const refusals = files
    .map(refusePhoto)
    .filter((reason) => reason !== undefined)
  const photos = files.filter((file) => !refusePhoto(file))
  const room = Math.max(0, MOST_PHOTOS - count)
  if (photos.length <= room) return { photos, refusals }
  const most = `${MOST_PHOTOS} is the most an expense can have`
  return {
    photos: [],
    refusals: [
      room === 0
        ? `You can’t add more photos, as ${most}.`
        : `You can add ${room} ${count > 0 ? 'more ' : ''}at most, as ${most}. Choose again.`,
      ...refusals,
    ],
  }
}
