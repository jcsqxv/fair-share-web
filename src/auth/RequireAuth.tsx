import { useAuth } from 'react-oidc-context'
import { Outlet } from 'react-router'

import { SignIn } from './SignIn'

// Signing in takes a click. Redirecting by itself would loop forever if the
// API kept refusing a token that Keycloak was happy to issue again.
export function RequireAuth() {
  const auth = useAuth()

  if (auth.isAuthenticated) return <Outlet />
  if (auth.isLoading) return <p className="p-6">Loading…</p>
  return <SignIn />
}
