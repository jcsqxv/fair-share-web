import { useEffect, useState } from 'react'
import { useAuth } from 'react-oidc-context'
import { Outlet, useLocation } from 'react-router'

import { getDestination, rememberDestination } from './destination'
import { Opening } from './Opening'
import {
  forgetFailedCheck,
  isSessionCheckDue,
  rememberSessionCheck,
} from './sessionCheck'
import { SignedOut } from './SignedOut'
import { forgetSignedOut, useSignedOut } from './signOut'
import { SignIn, type Form } from './SignIn'

export function RequireAuth() {
  const { isAuthenticated, isLoading, error, signinRedirect } = useAuth()
  const { pathname, search, hash } = useLocation()
  const returnTo = getDestination(pathname, search + hash)
  const [opening, setOpening] = useState<Form>()
  const ending = useSignedOut()
  // Said until the person tries to sign in. Why that failed comes first.
  const isExpired = ending === 'expired' && !error?.source.startsWith('signin')
  const isDue =
    !isExpired && !isAuthenticated && !isLoading && isSessionCheckDue(error)

  // Without a form, so the person sees nothing of it. Never after the API
  // refused a token: Keycloak would issue the same one again, forever.
  useEffect(() => {
    if (!isDue || !isSessionCheckDue(error)) return
    rememberSessionCheck(error !== undefined)
    rememberDestination(returnTo)
    void signinRedirect({
      state: { returnTo },
      prompt: 'none',
      // Back must not lead to an address that only sends people on.
      redirectMethod: 'replace',
    })
  }, [isDue, error, returnTo, signinRedirect])

  useEffect(() => {
    if (!isAuthenticated) return
    forgetFailedCheck()
    forgetSignedOut()
  }, [isAuthenticated])

  if (isAuthenticated) return <Outlet />
  // Pressing a button there counts as loading too, but must not empty the page.
  if (isDue || (isLoading && !opening)) return <Opening />

  const open = (form: Form, to = returnTo) => {
    setOpening(form)
    // A new attempt, which may be overtaken by another tab in turn.
    forgetFailedCheck()
    rememberDestination(to)
    void signinRedirect({
      state: { returnTo: to },
      ...(form === 'create' && { prompt: 'create' }),
    }).finally(() => setOpening(undefined))
  }
  // Someone who opens another link after signing out is on their way
  // somewhere, and someone who was signed out has yet to get there.
  const hasLeft =
    ending !== null && !error && /^\/(account(\/|$)|$)/.test(pathname)
  if (isExpired || hasLeft) {
    return (
      <SignedOut
        isOpening={opening !== undefined}
        onSignIn={() => open('sign-in', isExpired ? returnTo : '/')}
      />
    )
  }
  return <SignIn returnTo={returnTo} opening={opening} onOpen={open} />
}
