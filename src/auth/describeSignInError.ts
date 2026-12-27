import type { ErrorContext } from 'react-oidc-context'

const codeOf = ({ innerError: cause }: ErrorContext): unknown =>
  typeof cause === 'object' && cause !== null && 'error' in cause
    ? cause.error
    : undefined

/**
 * Whether the sign-in was used up or overtaken, as when the link in the email
 * opened a second tab. The person may well be signed in by now.
 */
export const isInterrupted = (error: ErrorContext): boolean =>
  // The library has no code for the first one. It happens when the address is
  // opened again, or in a browser that didn't start the sign-in.
  error.message.includes('No matching state') ||
  codeOf(error) === 'invalid_grant' ||
  codeOf(error) === 'temporarily_unavailable'

/**
 * Puts a failed sign-in into words. Finding that nobody is signed in isn't a
 * failure, and has none.
 */
export function describeSignInError(error: ErrorContext): string | undefined {
  // The person stayed signed in until the renewal failed.
  if (error.source === 'renewSilent' || error.source === 'signinSilent') {
    return 'You’ve been signed out. Sign in again to carry on.'
  }
  const cause: unknown = error.innerError
  const code = codeOf(error)

  if (code === 'login_required' || code === 'interaction_required') {
    return undefined
  }
  if (code === 'access_denied') {
    return 'You didn’t finish signing in. You can try again.'
  }
  if (isInterrupted(error)) {
    return 'That sign-in has expired or was already used. Sign in again.'
  }
  // What fetch throws when there is no answer.
  if (cause instanceof TypeError) {
    return 'Couldn’t reach the sign-in page. Check your connection, then try again.'
  }
  return 'Something went wrong while signing in. Try again.'
}
