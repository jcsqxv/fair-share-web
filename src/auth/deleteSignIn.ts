import { chooseAppearance } from '@/app/appearance'
import {
  forgetAccountDeleted,
  isAccountDeleted,
  onAccountDeletedElsewhere,
  rememberAccountDeleted,
} from './accountDeleted'
import { isOpenToAll } from './openToAll'
import { endSession, userManager } from './session'
import { skipSessionCheck } from './sessionCheck'
import { endAs } from './signOut'

/** Tells Keycloak's answers to this from those to a sign-in. */
const STATE = 'account-deleted'
// In this tab until it's known how it went. Holds the ID token, which only
// names the session that Keycloak is to end.
const LEFT = 'leftToDeleteSignIn'
const ASKED = 'askedAboutSignIn'

/**
 * The address of one of Keycloak's pages. No verifier is kept for the code that
 * may come back, so nobody can exchange it: the new token would make the API
 * start a new, empty account.
 */
async function prepareVisit(more: Record<string, string>) {
  const { client_id, redirect_uri } = userManager.settings
  const address = new URL(
    await userManager.metadataService.getAuthorizationEndpoint(),
  )
  address.search = new URLSearchParams({
    client_id,
    redirect_uri,
    response_type: 'code',
    scope: 'openid',
    state: STATE,
    code_challenge: crypto.randomUUID() + crypto.randomUUID(),
    code_challenge_method: 'S256',
    ...more,
  }).toString()
  startAfreshOnReturn()
  return address.href
}

/** The browser can bring a page back as it was, which is out of date by then. */
function startAfreshOnReturn() {
  window.addEventListener('pageshow', ({ persisted }) => {
    if (persisted) window.location.reload()
  })
}

/** After the API deleted the account: on to deleting the email and password. */
export async function deleteSignIn() {
  // First, so that a renewal on its way can't sign the person in again.
  rememberAccountDeleted()
  const idToken = (await userManager.getUser())?.id_token
  // The next person here may not want it, and Keycloak follows the device.
  chooseAppearance('device')
  endAs('leaving')
  await endSession()
  // Everything else about the person, such as the page they were on.
  sessionStorage.clear()
  rememberAccountDeleted()
  skipSessionCheck()
  sessionStorage.setItem(LEFT, idToken ?? '')
  endAs('leaving')
  try {
    window.location.assign(await prepareVisit({ kc_action: 'delete_account' }))
  } catch {
    sessionStorage.removeItem(LEFT)
    endAs('sign-in-kept')
  }
}

/**
 * For when the app starts in a tab that left to delete the sign-in, however the
 * person came back. Resolves to whether the browser is leaving again.
 */
export async function finishDeletingSignIn(): Promise<boolean> {
  const { pathname, search } = window.location
  const answer = new URLSearchParams(search)
  const isAnswer =
    pathname === '/auth/callback' && answer.get('state') === STATE
  const idToken = sessionStorage.getItem(LEFT)

  if (idToken === null) {
    // Opened in another tab, where it means nothing.
    if (isAnswer) {
      skipSessionCheck()
      window.history.replaceState(null, '', '/')
    }
    if (isAccountDeleted()) await leaveSession()
    return false
  }
  // Anyone may read these at any time. The rest waits.
  if (isOpenToAll(pathname)) return false

  // So that the sign-in library doesn't see the code.
  window.history.replaceState(null, '', '/')
  if (!isAnswer && !sessionStorage.getItem(ASKED)) {
    // Once only, or it could go round in circles.
    sessionStorage.setItem(ASKED, 'yes')
    try {
      window.location.replace(await prepareVisit({ prompt: 'none' }))
      return true
    } catch {
      // Not reachable, so nothing more is known.
    }
  }
  sessionStorage.removeItem(LEFT)
  sessionStorage.removeItem(ASKED)
  if (answer.get('error') === 'login_required') {
    forgetAccountDeleted()
    endAs('deleted')
    return false
  }
  endAs('sign-in-kept')
  // Without it, Keycloak would ask whether to sign out.
  if (!idToken) return false
  startAfreshOnReturn()
  try {
    await userManager.signoutRedirect({ id_token_hint: idToken })
    return true
  } catch {
    return false
  }
}

/** Ends this tab's session, if there is one, after a deletion in another tab. */
async function leaveSession() {
  if (!(await userManager.getUser())) return
  endAs('deleted')
  await endSession()
  sessionStorage.clear()
  skipSessionCheck()
  endAs('deleted')
}

onAccountDeletedElsewhere(() => void leaveSession())
