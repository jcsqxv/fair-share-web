import { useSyncExternalStore } from 'react'

/**
 * What happens to the account right now. "asking-again": the API found the
 * sign-in too old, and Keycloak's page is about to open once more. "unclear":
 * no answer came back, so the account may or may not be gone. "checking": the
 * app is finding out which.
 */
export type Step = 'deleting' | 'asking-again' | 'unclear' | 'checking'

/** Why the account still exists after all. */
export type NotDeleted =
  | { why: 'not-confirmed' }
  | { why: 'too-late' }
  | { why: 'someone-else' }
  | { why: 'not-fresh' }
  /** Keycloak didn't answer. */
  | { why: 'unreachable' }
  /** The request got lost, and the account is still there. */
  | { why: 'cut-off' }
  /** It can't be said whether it was deleted. */
  | { why: 'unknown' }
  /** The API had a reason. */
  | { why: 'refused'; error: Error }

// In memory only: neither an address nor a page loaded again can bring it back.
let step: Step | undefined
let notDeleted: NotDeleted | undefined
const listeners = new Set<() => void>()

export function setStep(next: Step | undefined) {
  step = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** While this is set, nothing else of the app may show or ask for anything. */
export const useDeletion = () => useSyncExternalStore(subscribe, () => step)

/** Ends it with the account as it was. The page for deleting says why. */
export function keepAccount(reason: NotDeleted) {
  notDeleted = reason
  setStep(undefined)
}

export const getNotDeleted = () => notDeleted

/** For once it has been said, or is about to be out of date. */
export function forgetNotDeleted() {
  notDeleted = undefined
}
