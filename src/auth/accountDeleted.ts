// For every tab of this browser, also one opened later. Keycloak may still know
// the person, and signing them in by itself would start a new, empty account.
const KEY = 'accountDeleted'

const WITH_SIGN_IN = 'with-sign-in'

// For when the browser keeps nothing. Then it holds for this page only.
let isDeletedHere = false

export function isAccountDeleted(): boolean {
  try {
    return localStorage.getItem(KEY) !== null
  } catch {
    return isDeletedHere
  }
}

/** Whether Keycloak deleted the email and password along with it. */
export function isSignInDeleted(): boolean {
  try {
    return localStorage.getItem(KEY) === WITH_SIGN_IN
  } catch {
    return false
  }
}

/** Empties what the browser keeps for every tab, but for this. */
export function rememberAccountDeleted(withSignIn = false) {
  isDeletedHere = true
  try {
    localStorage.clear()
    localStorage.setItem(KEY, withSignIn ? WITH_SIGN_IN : 'yes')
  } catch {
    // Not allowed to, so nothing was kept either.
  }
}

/** For once Keycloak knows nobody, or someone chooses to sign in. */
export function forgetAccountDeleted() {
  isDeletedHere = false
  try {
    localStorage.removeItem(KEY)
  } catch {
    // It was never kept.
  }
}

/** Calls back when the account is deleted in another tab. */
export function onAccountDeletedElsewhere(react: () => void) {
  window.addEventListener('storage', ({ key }) => {
    if (key === KEY && isAccountDeleted()) react()
  })
}
