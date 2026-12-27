import { useAuth } from 'react-oidc-context'
import { useLocation } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { Logo, LogoMark } from '@/components/Logo'
import { SplitPage } from '@/components/SplitPage'
import { Button } from '@/components/ui/button'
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
    <main className="flex min-h-svh flex-col">
      <SplitPage
        art={<LogoMark className="w-full" />}
        artClassName="block-other"
      >
        <Logo className="mb-6.5 md:mb-auto" />
        <h1 className="text-[min(3.25rem,13vw)] leading-[0.98] tracking-[-0.05em] md:pt-10 md:text-[min(5.5rem,4.9vw)]">
          {invited ? (
            'You’ve been invited to a group'
          ) : (
            <>
              Share costs.{' '}
              <span className="block whitespace-nowrap">End up square.</span>
            </>
          )}
        </h1>
        <p className="mt-4.5 mb-6.5 max-w-[38ch] text-lg text-pretty text-muted-foreground md:text-xl">
          {invited
            ? 'Create an account or sign in to join it. FairShare keeps track of what you spend together and who owes whom.'
            : 'Add what you spend together, see who owes whom, and pay each other back with proof.'}
        </p>
        {auth.error && (
          <Notice role="alert" tone="problem" className="mb-6.5 md:px-5">
            {describeSignInError(auth.error)}
          </Notice>
        )}
        <div className="flex flex-wrap gap-2.5">
          {/* Opens Keycloak's registration form instead of its sign-in form. */}
          <Button size="lg" onClick={() => go({ prompt: 'create' })}>
            Create account
          </Button>
          <Button size="lg" variant="outline" onClick={() => go()}>
            Sign in
          </Button>
        </div>
        {invited && (
          <p className="mt-6.5 max-w-[48ch] text-muted-foreground">
            New here? If you confirm your email on another device, open the
            invite link again afterwards.
          </p>
        )}
      </SplitPage>
    </main>
  )
}
