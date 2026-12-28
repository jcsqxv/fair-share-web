import { useSyncExternalStore } from 'react'

import { endSession, userManager } from './session'
import { skipSessionCheck } from './sessionCheck'

/**
 * How the session ended. "here-only": Keycloak still knows the person.
 * "expired": the API or Keycloak refused it.
 */
type Ending = 'signed-out' | 'here-only' | 'deleted' | 'expired'

// Signing out leads through Keycloak, so the tab has to remember it.
const KEY = 'signedOut'
const listeners = new Set<() => void>()

function set(ending: Ending | undefined) {
  if (ending) sessionStorage.setItem(KEY, ending)
  else sessionStorage.removeItem(KEY)
  listeners.forEach((listener) => listener())
}

/** Signs out here and at Keycloak, also after the account was deleted. */
export async function signOut(ending: 'signed-out' | 'deleted') {
  set(ending)
  // Or the tab would ask Keycloak at once whether they are signed in there.
  skipSessionCheck()
  try {
    await userManager.signoutRedirect()
  } catch {
    if (ending === 'signed-out') set('here-only')
    await endSession()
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

export const useSignedOut = () =>
  useSyncExternalStore(
    subscribe,
    () => sessionStorage.getItem(KEY) as Ending | null,
  )
