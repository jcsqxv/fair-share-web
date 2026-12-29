import {
  ErrorTimeout,
  OidcClient,
  User,
  WebStorageStateStore,
} from 'oidc-client-ts'

import { isAccountDeleted } from './accountDeleted'
import { startAfreshOnReturn } from './deleteSignIn'
import { forgetNotDeleted, keepAccount, setStep } from './deletion'
import { signInSettings, userManager } from './session'

const PAGE = '/account/delete'
/** Tells Keycloak's answers to this from those to a sign-in. */
const NAME = 'delete-account'

// All in this tab only, so that no other can go on with it.
const PREFIX = 'deletion'
/** Who pressed "Continue", and when. Taken away by whatever happens next. */
const ASKED = `${PREFIX}Asked`
/** The request to delete is on its way to the API. */
const SENT = `${PREFIX}Sent`

const MOST_MS = 5 * 60_000

type Asked = {
  sub: string
  at: number
  /** Whether the API found the sign-in before this one too old. */
  isAgain: boolean
}

/**
 * Apart from the app's own sign-in, which knows nothing of this one: what
 * comes back can't be exchanged in another tab, or for anything else.
 */
const openClient = () =>
  new OidcClient({
    ...signInSettings,
    stateStore: new WebStorageStateStore({
      store: window.sessionStorage,
      prefix: `${PREFIX}State.`,
    }),
  })

// Apart, as only someone who deletes their account needs it.
const loadDeleting = () => import('@/account/deleteAccount')

export const rememberSent = () => sessionStorage.setItem(SENT, 'yes')

/** Also that a request was sent, once it's known what came of it. */
export function forgetAsking() {
  for (const key of Object.keys(sessionStorage))
    if (key.startsWith(PREFIX)) sessionStorage.removeItem(key)
}

function readAsked(): Asked | undefined {
  try {
    const asked: unknown = JSON.parse(sessionStorage.getItem(ASKED) ?? 'null')
    if (
      typeof asked === 'object' &&
      asked !== null &&
      'sub' in asked &&
      typeof asked.sub === 'string' &&
      'at' in asked &&
      typeof asked.at === 'number'
    )
      return {
        sub: asked.sub,
        at: asked.at,
        isAgain: 'isAgain' in asked && asked.isAgain === true,
      }
  } catch {
    // Not written by the app, so nobody asked.
  }
}

/**
 * Leaves for Keycloak, which has the person sign in again. Only for the button
 * that says so: whoever comes back from there has their account deleted.
 * Throws when it stays here, as when Keycloak can't be reached.
 */
export async function askToConfirm(isAgain = false) {
  forgetNotDeleted()
  forgetAsking()
  const user = await userManager.getUser()
  // Signed out in the meantime, which the app then shows.
  if (!user || isAccountDeleted()) throw new Error('Nobody is signed in')
  const { url } = await openClient().createSigninRequest({
    prompt: 'login',
    url_state: NAME,
  })
  const asked: Asked = { sub: user.profile.sub, at: Date.now(), isAgain }
  sessionStorage.setItem(ASKED, JSON.stringify(asked))
  startAfreshOnReturn()
  window.location.assign(url)
}

/**
 * For when the app starts, before anything else looks at the address. Resolves to
 * what deletes the account, only if this tab asked for it a moment ago, and the
 * same person has now signed in again. In every other case nothing is deleted.
 */
export async function receiveConfirmation(): Promise<(() => void) | undefined> {
  const { pathname, search, href } = window.location
  const state = new URLSearchParams(search).get('state')
  const isAnswer =
    pathname === '/auth/callback' && !!state?.endsWith(`;${NAME}`)
  const asked = readAsked()
  const wasSent = sessionStorage.getItem(SENT) !== null
  // Taken before anything can fail, so that it counts once.
  sessionStorage.removeItem(ASKED)
  // Nor may the code stay in the address or the history.
  if (isAnswer || wasSent) window.history.replaceState(null, '', PAGE)

  // Deleted in another tab. A code exchanged now would start a new, empty
  // account.
  if (isAccountDeleted()) {
    forgetAsking()
    return
  }
  // Loaded again before the API answered. It isn't asked to delete twice.
  if (wasSent) {
    setStep('checking')
    return () => void checkDeletion()
  }
  if (!isAnswer && !asked) return

  try {
    const reason =
      isAnswer && asked ? await whyNotNow(asked, href) : 'not-confirmed'
    forgetAsking()
    if (reason) {
      keepAccount({ why: reason })
      return
    }
    const { isAgain } = asked!
    setStep('deleting')
    return () =>
      void loadDeleting().then(
        ({ deleteAccount }) => deleteAccount(isAgain),
        // Nothing was sent yet.
        () => keepAccount({ why: 'unreachable' }),
      )
  } catch (error) {
    forgetAsking()
    keepAccount({
      why:
        error instanceof TypeError || error instanceof ErrorTimeout
          ? 'unreachable'
          : // "Cancel", a sign-in that ran out, or an answer already used.
            'not-confirmed',
    })
  }
}

/** Signs in with the answer, and gives a reason not to delete if there is one. */
async function whyNotNow({ sub, at }: Asked, answer: string) {
  const age = Date.now() - at
  if (age < 0 || age > MOST_MS) return 'too-late'
  const user = new User(await openClient().processSigninResponse(answer))
  // Whoever it is, they are the one signed in now.
  if (!isAccountDeleted()) await userManager.storeUser(user)
  return user.profile.sub === sub ? undefined : 'someone-else'
}

/** Finds out whether the account is gone, for when the API's answer is lost. */
export async function checkDeletion() {
  setStep('checking')
  try {
    const { findOut } = await loadDeleting()
    await findOut()
  } catch {
    setStep('unclear')
  }
}
