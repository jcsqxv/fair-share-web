import type { ErrorContext } from 'react-oidc-context'

/** Puts a failed sign-in into words. */
export function describeSignInError(error: ErrorContext): string {
  // The person stayed signed in until the renewal failed.
  if (error.source === 'renewSilent' || error.source === 'signinSilent') {
    return 'You’ve been signed out. Sign in again to carry on.'
  }
  const cause: unknown = error.innerError
  const code =
    typeof cause === 'object' && cause !== null && 'error' in cause
      ? cause.error
      : undefined

  if (code === 'access_denied') {
    return 'You didn’t finish signing in. You can try again.'
  }
  // The library has no code for this one. It happens when the address is
  // opened again, or in a browser that didn't start the sign-in. After
  // registering, the first tab gets it too, as the email opens a second one.
  if (
    error.message.includes('No matching state') ||
    code === 'invalid_grant' ||
    code === 'temporarily_unavailable'
  ) {
    return 'That sign-in has expired or was already used. Sign in again.'
  }
  // What fetch throws when there is no answer.
  if (cause instanceof TypeError) {
    return 'Couldn’t reach the sign-in page. Check your connection, then try again.'
  }
  return 'Something went wrong while signing in. Try again.'
}
