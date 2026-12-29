import { usePageTitle } from '@/app/usePageTitle'
import { LogoBar } from '@/components/Logo'
import { PlainPage } from '@/components/PlainPage'
import { Button } from '@/components/ui/button'
import { useSeeingSignedOut, useSignedOut } from './signOut'

const words = {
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
  deleted: {
    title: 'Your account is deleted',
    message:
      'Your sign-in still exists. If you use it again, you start with a new, empty account.',
  },
}

type SignedOutProps = { isOpening: boolean; onSignIn: () => void }

export function SignedOut({ isOpening, onSignIn }: SignedOutProps) {
  const { title, message } = words[useSignedOut() ?? 'signed-out']
  usePageTitle(title)
  useSeeingSignedOut()
  return (
    <div className="flex min-h-svh flex-col">
      <LogoBar isLink />
      <main className="flex flex-1 flex-col">
        <PlainPage title={title} message={message}>
          <Button
            size="lg"
            className="max-md:w-full"
            disabled={isOpening}
            onClick={onSignIn}
          >
            {isOpening ? 'Opening…' : 'Sign in'}
          </Button>
        </PlainPage>
      </main>
    </div>
  )
}
