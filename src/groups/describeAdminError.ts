import { describeFailure } from '@/api/describeFailure'
import { ApiError } from '@/api/errors'

/** Puts into words why something only admins can do didn't work. */
export function describeAdminError(error: Error): string {
  // The API's own words for some of these have an id or raw numbers in them.
  switch (error instanceof ApiError && error.code) {
    case 'ARCHIVED_GROUP':
      return 'This group has been archived, so nothing in it can be changed.'
    case 'UNSETTLED_BALANCE':
      return 'They can’t be removed until they’re square.'
    case 'PENDING_SETTLEMENTS':
      return 'They can’t be removed while a payment from or to them isn’t confirmed.'
    case 'ACCESS_DENIED':
      return 'Only admins can do that, and you aren’t one any more.'
    default:
      return describeFailure(error)
  }
}
