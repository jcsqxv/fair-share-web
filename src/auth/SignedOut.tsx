import { usePageTitle } from '@/app/usePageTitle'
import { LogoBar } from '@/components/Logo'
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
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
        <h1 className="text-4xl leading-[1.05] tracking-[-0.04em] md:text-[3.25rem]">
          {title}
        </h1>
        <p className="mt-3 mb-6 max-w-[48ch] text-[1.0625rem] text-pretty">
          {message}
        </p>
        <Button size="lg" disabled={isOpening} onClick={onSignIn}>
          {isOpening ? 'Opening…' : 'Sign in'}
        </Button>
      </main>
    </div>
  )
}
