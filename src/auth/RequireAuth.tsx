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
import { SignIn, type Form } from './SignIn'

export function RequireAuth() {
  const { isAuthenticated, isLoading, error, signinRedirect } = useAuth()
  const { pathname, search, hash } = useLocation()
  const returnTo = getDestination(pathname, search + hash)
  const [opening, setOpening] = useState<Form>()
  const isDue = !isAuthenticated && !isLoading && isSessionCheckDue(error)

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

  if (isAuthenticated) return <Outlet />
  // Pressing a button there counts as loading too, but must not empty the page.
  if (isDue || (isLoading && !opening)) return <Opening />

  const open = (form: Form) => {
    setOpening(form)
    // A new attempt, which may be overtaken by another tab in turn.
    forgetFailedCheck()
    rememberDestination(returnTo)
    void signinRedirect({
      state: { returnTo },
      ...(form === 'create' && { prompt: 'create' }),
    }).finally(() => setOpening(undefined))
  }
  return <SignIn returnTo={returnTo} opening={opening} onOpen={open} />
}
