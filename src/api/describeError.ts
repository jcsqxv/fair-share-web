import { ApiError } from './errors'

type Description = {
  title: string
  message: string
  /** Whether asking again could work. */
  canRetry: boolean
}

/** Puts a failed load into words. `what` completes "Couldn't load ...". */
export function describeError(error: Error, what: string): Description {
  const title = `Couldn’t load ${what}`

  if (!(error instanceof ApiError)) {
    return {
      title,
      message:
        'Check your connection, then try again. Nothing you’ve added is lost.',
      canRetry: true,
    }
  }
  if (error.code === 'ACCESS_DENIED') {
    // The API answers the same for a group that doesn't exist.
    return {
      title: 'You’re not in this group',
      message:
        'You may have left, or been removed. Ask one of its admins for an invite link.',
      canRetry: false,
    }
  }
  if (error.status === 404) {
    return {
      title: 'We couldn’t find that',
      message: 'It may have been deleted, or the link may be wrong.',
      canRetry: false,
    }
  }
  if (error.status === 429) {
    return {
      title: 'Too many requests',
      message: error.retryAfter
        ? `You can try again in ${duration(error.retryAfter)}.`
        : 'Wait a moment, then try again.',
      canRetry: true,
    }
  }
  if (error.status >= 500) {
    return {
      title,
      message: 'Something went wrong on our side. Try again in a few minutes.',
      canRetry: true,
    }
  }
  return { title, message: error.message, canRetry: true }
}

function duration(seconds: number): string {
  const [count, unit] =
    seconds < 90 ? [seconds, 'second'] : [Math.ceil(seconds / 60), 'minute']
  return `${count} ${unit}${count === 1 ? '' : 's'}`
}
