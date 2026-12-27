import { ApiError } from '@/api/errors'

/** Why a photo wasn't saved, and what can be done about it. */
export function describePhotoError(error: Error | null): {
  text: string
  /** `retry` sends the same photo, which would be refused again otherwise. */
  next: 'retry' | 'choose' | 'reload'
} {
  if (!(error instanceof ApiError) || error.status >= 500) {
    return { text: 'That photo didn’t upload.', next: 'retry' }
  }
  if (error.status === 429) return { text: error.message, next: 'retry' }
  switch (error.code) {
    case 'FILE_TOO_LARGE':
      return {
        text: 'That photo is too big. Use a JPEG, PNG or WebP of up to 5 MB.',
        next: 'choose',
      }
    // The API names both by their ids.
    case 'EXPENSE_NOT_FOUND':
      return { text: 'This expense has been deleted.', next: 'reload' }
    case 'PAYER_NOT_FOUND':
      return {
        text: 'This person is no longer listed as having paid.',
        next: 'reload',
      }
    case 'ACCESS_DENIED':
    case 'ARCHIVED_GROUP':
      return { text: 'You can no longer change this photo.', next: 'reload' }
    default:
      return { text: error.message, next: 'choose' }
  }
}
