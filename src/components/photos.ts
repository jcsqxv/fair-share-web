/** The types of photo the API takes. */
export const photoTypes = ['image/jpeg', 'image/png', 'image/webp']

const MOST_BYTES = 5 * 1024 * 1024

/** Why the API would refuse a file, or nothing when it is fine. */
export function refusePhoto({ name, type, size }: File): string | undefined {
  if (!photoTypes.includes(type) || size === 0) {
    return `Can’t use ${name}. Use a JPEG, PNG or WebP photo.`
  }
  return size > MOST_BYTES
    ? `${name} is too big. Use a JPEG, PNG or WebP of up to 5 MB.`
    : undefined
}
