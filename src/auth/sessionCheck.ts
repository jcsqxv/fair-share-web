import type { ErrorContext } from 'react-oidc-context'

import { isAccountDeleted } from './accountDeleted'
import { isInterrupted } from './describeSignInError'

const OPENED = 'sessionChecked'
const FAILED = 'sessionCheckedAfterFailure'

/**
 * Whether to ask Keycloak if the person is signed in there, such as after
 * confirming their email in another tab. Once when a tab opens, and once after
 * an interrupted sign-in, so that it can never go round in circles. Never after
 * the account was deleted, as the answer would start a new one.
 */
export function isSessionCheckDue(error: ErrorContext | undefined): boolean {
  if (isAccountDeleted()) return false
  if (error) return isInterrupted(error) && !sessionStorage.getItem(FAILED)
  return !sessionStorage.getItem(OPENED)
}

/** Call before asking. */
export function rememberSessionCheck(isAfterFailure: boolean) {
  if (isAfterFailure) sessionStorage.setItem(FAILED, 'yes')
  skipSessionCheck()
}

/** For a tab that has asked, or whose session was ended on purpose. */
export function skipSessionCheck() {
  sessionStorage.setItem(OPENED, 'yes')
}

/** After signing in, or on starting again: a later interruption is a new one. */
export function forgetFailedCheck() {
  sessionStorage.removeItem(FAILED)
}
