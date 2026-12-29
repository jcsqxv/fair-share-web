import { useEffect, useSyncExternalStore } from 'react'

import { chooseAppearance } from '@/app/appearance'
import { endSession, userManager } from './session'
import { skipSessionCheck } from './sessionCheck'

/**
 * How the session ended. "here-only": Keycloak still knows the person.
 * "expired": the API or Keycloak refused it. "leaving": the account is deleted,
 * and Keycloak's page for deleting the sign-in is about to open.
 * "sign-in-kept": the same, without having deleted the sign-in. "all-deleted":
 * the account and the sign-in went together.
 */
type Ending =
  | 'signed-out'
  | 'here-only'
  | 'expired'
  | 'leaving'
  | 'deleted'
  | 'sign-in-kept'
  | 'all-deleted'

// Signing out leads through Keycloak, so the tab has to remember it.
const KEY = 'signedOut'
// Says that the person has seen how it ended, which then isn't said again.
const SEEN = 'signedOutSeen'
const listeners = new Set<() => void>()

// Looked up once: what is on the screen stays there until the next page load.
let wasSeenBefore = sessionStorage.getItem(SEEN) !== null
// On the way to Keycloak the page shows for a moment, which isn't seeing it.
let isLeaving = false

function set(ending: Ending | undefined) {
  wasSeenBefore = false
  sessionStorage.removeItem(SEEN)
  if (ending) sessionStorage.setItem(KEY, ending)
  else sessionStorage.removeItem(KEY)
  listeners.forEach((listener) => listener())
}

/** Says how the session ended, once the account is deleted. */
export function endAs(
  ending: 'leaving' | 'deleted' | 'sign-in-kept' | 'all-deleted',
) {
  isLeaving = ending === 'leaving'
  set(ending)
}

/** Signs out here and at Keycloak. */
export async function signOut() {
  // The next person here may not want it, and Keycloak follows the device.
  chooseAppearance('device')
  isLeaving = true
  set('signed-out')
  // Or the tab would ask Keycloak at once whether they are signed in there.
  skipSessionCheck()
  try {
    await userManager.signoutRedirect()
  } catch {
    set('here-only')
    await endSession()
  } finally {
    // Only when the page is still here, or was brought back by the browser.
    isLeaving = false
    listeners.forEach((listener) => listener())
  }
}

/** Ends a session that was refused. One ended on purpose keeps its words. */
export async function expireSession() {
  if (!isSigningOut()) set('expired')
  await endSession()
}

/** Whether the app itself is ending the session. */
export const isSigningOut = () => sessionStorage.getItem(KEY) !== null

/**
 * For once someone signs in again. Declared rather than a const, as session.ts
 * and this file import each other.
 */
export function forgetSignedOut() {
  set(undefined)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** How the session ended, until a page load after the person saw it. */
export const useSignedOut = () =>
  useSyncExternalStore(subscribe, () =>
    wasSeenBefore ? null : (sessionStorage.getItem(KEY) as Ending | null),
  )

/** For the page that says how the session ended. */
export function useSeeingSignedOut() {
  const isSeen = useSyncExternalStore(subscribe, () => !isLeaving)
  useEffect(() => {
    if (isSeen) sessionStorage.setItem(SEEN, 'yes')
  }, [isSeen])
}
