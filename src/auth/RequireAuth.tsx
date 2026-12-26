import { useAuth } from 'react-oidc-context'
import { Outlet, useLocation } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { getDestination, rememberDestination } from './destination'

// Signing in takes a click. Redirecting by itself would loop forever if the
// API kept refusing a token that Keycloak was happy to issue again.
export function RequireAuth() {
  const auth = useAuth()

  if (auth.isAuthenticated) return <Outlet />
  if (auth.isLoading) return <p className="p-6">Loading…</p>
  return <SignIn />
}

function SignIn() {
  const auth = useAuth()
  const { pathname, search, hash } = useLocation()
  usePageTitle('Sign in')
  const returnTo = getDestination(pathname, search + hash)

  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center gap-4 p-6">
      <h1>
        <Logo className="text-3xl" />
      </h1>
      <p className="text-muted-foreground">Sign in to continue.</p>
      {auth.error && (
        <p role="alert" className="text-destructive">
          Sign-in failed: {auth.error.message}
        </p>
      )}
      <Button
        onClick={() => {
          rememberDestination(returnTo)
          void auth.signinRedirect({ state: { returnTo } })
        }}
      >
        Sign in
      </Button>
    </main>
  )
}
