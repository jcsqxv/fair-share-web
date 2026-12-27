import { useAuth } from 'react-oidc-context'
import { useLocation } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Notice } from '@/components/ui/notice'
import { describeSignInError } from './describeSignInError'
import { getDestination, rememberDestination } from './destination'

export function SignIn() {
  const auth = useAuth()
  const { pathname, search, hash } = useLocation()
  const returnTo = getDestination(pathname, search + hash)
  const invited = returnTo.startsWith('/join/')
  usePageTitle('Sign in')

  const go = (options?: { prompt: string }) => {
    rememberDestination(returnTo)
    void auth.signinRedirect({ state: { returnTo }, ...options })
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-118 flex-col justify-center gap-6 px-4 py-8">
      <Logo className="self-center text-[1.75rem]" />
      <Card>
        <h1 className="text-[1.75rem] leading-tight sm:text-3xl">
          {invited
            ? 'You’ve been invited to a group'
            : 'Share costs. Settle up fairly.'}
        </h1>
        <p className="text-pretty text-muted-foreground">
          {invited
            ? 'Sign in or create an account to join it. FairShare keeps track of what you spend together and who owes whom.'
            : 'Add what you spend together, see who owes whom, and pay each other back with proof.'}
        </p>
        {auth.error && (
          <Notice role="alert" tone="problem">
            {describeSignInError(auth.error)}
          </Notice>
        )}
        <div className="flex flex-col gap-3">
          <Button onClick={() => go()}>Sign in</Button>
          {/* Opens Keycloak's registration form instead of its sign-in form. */}
          <Button variant="outline" onClick={() => go({ prompt: 'create' })}>
            Create account
          </Button>
        </div>
        {invited && (
          <p className="text-sm text-muted-foreground">
            New here? If you confirm your email on another device, open the
            invite link again afterwards.
          </p>
        )}
      </Card>
    </main>
  )
}
