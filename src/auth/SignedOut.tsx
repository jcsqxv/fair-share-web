import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { LogoBar } from '@/components/Logo'
import { PlainPage } from '@/components/PlainPage'
import { Button } from '@/components/ui/button'
import { forgetSignedOut, useSeeingSignedOut, useSignedOut } from './signOut'

const words: Record<
  NonNullable<ReturnType<typeof useSignedOut>>,
  { title: string; message: ReactNode }
> = {
  'signed-out': { title: 'You’re signed out', message: 'See you next time.' },
  'here-only': {
    title: 'You’re signed out here',
    message:
      'We couldn’t reach the sign-in page, so this browser may still let you back in without a password. If others use it, sign in and out again.',
  },
  expired: {
    title: 'You were signed out',
    message: 'Sign in again to carry on.',
  },
  leaving: {
    title: 'Your account is deleted',
    message: 'Next, delete your sign-in. Opening that page…',
  },
  deleted: {
    title: 'Your account is deleted',
    message:
      'You’re signed out, and nothing about you is left in this browser.',
  },
  'all-deleted': {
    title: 'Your account is deleted',
    message:
      'Your email and password are gone as well. Thank you for trying FairShare.',
  },
  'sign-in-kept': {
    title: 'Your account is deleted',
    message: (
      <>
        Your sign-in still exists. If you use it again, you start with a new,
        empty account. To have it deleted, write to the address in the{' '}
        <Link
          to="/privacy#who-is-responsible"
          className="underline underline-offset-4 hover:no-underline"
        >
          privacy policy
        </Link>
        .
      </>
    ),
  },
}

type SignedOutProps = { isOpening: boolean; onSignIn: () => void }

export function SignedOut({ isOpening, onSignIn }: SignedOutProps) {
  const ending = useSignedOut() ?? 'signed-out'
  const { title, message } = words[ending]
  usePageTitle(title)
  useSeeingSignedOut()
  return (
    <div className="flex min-h-svh flex-col">
      <LogoBar isLink />
      <main className="flex flex-1 flex-col">
        <PlainPage
          title={title}
          message={message}
          // Nobody pressed anything just before it.
          isAlert={ending === 'all-deleted'}
        >
          {ending === 'all-deleted' ? (
            <Button asChild size="lg" className="max-md:w-full">
              <Link to="/" replace onClick={forgetSignedOut}>
                Back to the start
              </Link>
            </Button>
          ) : ending !== 'leaving' ? (
            <Button
              size="lg"
              className="max-md:w-full"
              disabled={isOpening}
              onClick={onSignIn}
            >
              {isOpening ? 'Opening…' : 'Sign in'}
            </Button>
          ) : null}
        </PlainPage>
      </main>
    </div>
  )
}
