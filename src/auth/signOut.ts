import { useSyncExternalStore } from 'react'

import { endSession, userManager } from './session'
import { skipSessionCheck } from './sessionCheck'

/** How the session ended. "here-only": Keycloak still knows the person. */
type Ending = 'signed-out' | 'here-only' | 'deleted'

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

/** Whether the app itself is ending the session. */
export const isSigningOut = () => sessionStorage.getItem(KEY) !== null

/** For once someone signs in again. */
export const forgetSignedOut = () => set(undefined)

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const useSignedOut = () =>
  useSyncExternalStore(
    subscribe,
    () => sessionStorage.getItem(KEY) as Ending | null,
  )
