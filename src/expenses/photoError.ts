import { ApiError } from '@/api/errors'
import { MOST_PHOTOS, sayTooBig } from '@/components/photos'
import { PhotoRefused } from '@/components/shrinkPhoto'

/** Whether the expense isn't what the page shows, so it has to load again. */
export function isOutdated(error: Error | null): boolean {
  return (
    error instanceof ApiError &&
    [
      'PHOTO_LIMIT_REACHED',
      'EXPENSE_NOT_FOUND',
      'ACCESS_DENIED',
      'ARCHIVED_GROUP',
    ].includes(error.code)
  )
}

/** Whether the same photo may be taken the next time. */
export function canRetry(error: Error | null): boolean {
  if (error instanceof PhotoRefused) return false
  return (
    !(error instanceof ApiError) || error.status >= 500 || error.status === 429
  )
}

/** Why a photo wasn't added. */
export function describePhotoError(error: Error | null, name: string): string {
  if (error instanceof PhotoRefused) return error.message
  if (!(error instanceof ApiError) || error.status >= 500) {
    return `${name} didn’t upload.`
  }
  switch (error.code) {
    case 'FILE_TOO_LARGE':
      return sayTooBig(name)
    case 'PHOTO_LIMIT_REACHED':
      return `Others added photos meanwhile, and ${MOST_PHOTOS} is the most an expense can have.`
    // The API names both by their ids.
    case 'EXPENSE_NOT_FOUND':
      return 'This expense has been deleted.'
    case 'ACCESS_DENIED':
    case 'ARCHIVED_GROUP':
      return 'You can no longer add photos to this expense.'
    case 'RATE_LIMITED':
      return error.message
    default:
      return `Can’t use ${name}. ${error.message}`
  }
}
