import { lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react'
import { useAuth } from 'react-oidc-context'
import { Outlet, useLocation } from 'react-router'

import { MissingPage } from '@/app/lazyPages'
import { clearSides } from '@/components/alone'
import { forgetAccountDeleted } from './accountDeleted'
import { Deleting } from './Deleting'
import { useDeletion } from './deletion'
import { getDestination, rememberDestination } from './destination'
import { isOpenToAll } from './openToAll'
import { Opening } from './Opening'
import {
  forgetFailedCheck,
  isSessionCheckDue,
  rememberSessionCheck,
} from './sessionCheck'
import { SignedOut } from './SignedOut'
import { useSignedOut } from './signOut'
import { SignIn, type Form } from './SignIn'

// Apart, so that nobody who is signed in waits for them.
const missing = (cause: unknown) => {
  throw new MissingPage('The page didn’t arrive', { cause })
}
const LandingPage = lazy(() =>
  import('@/pages/LandingPage').then(
    ({ LandingPage }) => ({ default: LandingPage }),
    missing,
  ),
)
const SignedOutLegalPage = lazy(() =>
  import('@/legal/SignedOutLegalPage').then(
    ({ SignedOutLegalPage }) => ({ default: SignedOutLegalPage }),
    missing,
  ),
)

export function RequireAuth() {
  const { isAuthenticated, isLoading, error, signinRedirect } = useAuth()
  const { pathname, search, hash } = useLocation()
  const returnTo = getDestination(pathname, search + hash)
  const [opening, setOpening] = useState<Form>()
  const ending = useSignedOut()
  const deletion = useDeletion()
  // Said until the person tries to sign in, or opens another page. Why signing
  // in failed comes first.
  const isExpired = ending === 'expired' && !error?.source.startsWith('signin')
  const isOpen = isOpenToAll(pathname)
  const isDue =
    !deletion &&
    !isOpen &&
    !isExpired &&
    !isAuthenticated &&
    !isLoading &&
    isSessionCheckDue(error)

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
    if (isAuthenticated) forgetFailedCheck()
  }, [isAuthenticated])

  // Pressing a button there counts as loading too, but must not empty the page.
  const isOpening = isDue || (isLoading && !opening)
  const isSignedOut = !isAuthenticated && !isOpening
  // A stored session that turned out to be over still got room for them.
  useLayoutEffect(() => {
    if (isSignedOut) clearSides()
  }, [isSignedOut])

  // Before anything that would ask the API for more with the same sign-in.
  if (deletion) return <Deleting step={deletion} />
  if (isAuthenticated) return <Outlet />
  if (isOpening) return <Opening />

  if (isOpen) {
    return (
      <Suspense fallback={<Opening />}>
        <SignedOutLegalPage />
      </Suspense>
    )
  }

  const open = (form: Form, to = returnTo) => {
    setOpening(form)
    // From here on it's the person's own choice.
    forgetAccountDeleted()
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
  if (returnTo.startsWith('/join/'))
    return <SignIn opening={opening} onOpen={open} />
  return (
    <Suspense fallback={<Opening />}>
      <LandingPage opening={opening} onOpen={open} />
    </Suspense>
  )
}
