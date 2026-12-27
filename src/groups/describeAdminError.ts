import { describeError } from '@/api/describeError'
import { ApiError } from '@/api/errors'

/** Puts into words why something only admins can do didn't work. */
export function describeAdminError(error: Error): string {
  if (!(error instanceof ApiError)) {
    return 'Couldn’t reach FairShare. Check your connection, then try again.'
  }
  switch (error.code) {
    // The API's own words for these have an id or raw numbers in them.
    case 'ARCHIVED_GROUP':
      return 'This group has been archived, so nothing in it can be changed.'
    case 'UNSETTLED_BALANCE':
      return 'They can’t be removed until they’re square.'
    case 'PENDING_SETTLEMENTS':
      return 'They can’t be removed while a payment is still waiting.'
    case 'ACCESS_DENIED':
      return 'Only admins can do that, and you aren’t one any more.'
  }
  if (error.status === 429) {
    const { title, message } = describeError(error, '')
    return `${title}. ${message}`
  }
  return error.status >= 500
    ? 'Something went wrong on our side. Try again in a few minutes.'
    : error.message
}
