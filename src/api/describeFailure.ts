import { describeError } from './describeError'
import { ApiError } from './errors'

/** Puts into words why something the person did, not a load, didn't work. */
export function describeFailure(error: Error): string {
  if (!(error instanceof ApiError)) {
    return 'Couldn’t reach FairShare. Check your connection, then try again.'
  }
  if (error.status === 429) {
    const { title, message } = describeError(error, '')
    return `${title}. ${message}`
  }
  return error.status >= 500
    ? 'Something went wrong on our side. Try again in a few minutes.'
    : error.message
}
