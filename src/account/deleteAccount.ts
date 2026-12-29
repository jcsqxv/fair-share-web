import { api, unwrap } from '@/api/client'
import { ApiError } from '@/api/errors'
import {
  askToConfirm,
  forgetAsking,
  rememberSent,
} from '@/auth/confirmDeletion'
import { deleteSignIn, leaveDeleted } from '@/auth/deleteSignIn'
import { keepAccount, setStep } from '@/auth/deletion'
import { userManager } from '@/auth/session'

/** How long the API may still be at it after its answer got lost. */
const GRACE_MS = 3000

/**
 * Deletes the account of whoever has just signed in, once. What comes next is
 * decided here: nothing else of the app is on the page.
 */
export async function deleteAccount(isAgain: boolean) {
  const idToken = (await userManager.getUser())?.id_token
  rememberSent()
  let answer
  try {
    answer = await unwrap(api.DELETE('/api/v1/account'))
  } catch (error) {
    // It may have been deleted all the same.
    if (!(error instanceof ApiError) || error.status >= 500) {
      setStep('checking')
      return findOut()
    }
    forgetAsking()
    if (error.code !== 'FRESH_SIGN_IN_REQUIRED')
      return keepAccount({ why: 'refused', error })
    if (isAgain) return keepAccount({ why: 'not-fresh' })
    setStep('asking-again')
    return askToConfirm(true).catch(() => keepAccount({ why: 'unreachable' }))
  }
  if (answer?.signInDeleted) await leaveDeleted()
  else await deleteSignIn(idToken)
  setStep(undefined)
}

/**
 * Asks for the account with the same token, which the API refuses once the
 * account is deleted. Never with a renewed one, which would start a new account.
 */
export async function findOut() {
  for (const isLast of [false, true]) {
    const user = await userManager.getUser()
    if (!user || (user.expires_in ?? 0) < 10) {
      forgetAsking()
      return keepAccount({ why: 'unknown' })
    }
    try {
      await unwrap(api.GET('/api/v1/account'))
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401)
        return setStep('unclear')
      await deleteSignIn(user.id_token, true)
      return setStep(undefined)
    }
    if (!isLast) await new Promise((go) => setTimeout(go, GRACE_MS))
  }
  forgetAsking()
  keepAccount({ why: 'cut-off' })
}
