import { useAuth } from 'react-oidc-context'

import { usePageTitle } from '@/app/usePageTitle'
import { shapes } from '@/account/shapes'
import { LogoBar } from '@/components/Logo'
import { ShapeArt } from '@/components/ShapeArt'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { describeSignInError } from './describeSignInError'

/** Keycloak's form for a new account, or for one that exists. */
export type Form = 'create' | 'sign-in'

type SignInProps = {
  returnTo: string
  /** The form that is on its way. */
  opening: Form | undefined
  onOpen: (form: Form) => void
}

export function SignIn({ returnTo, opening, onOpen }: SignInProps) {
  const { error } = useAuth()
  const problem = error && describeSignInError(error)
  const invited = returnTo.startsWith('/join/')
  usePageTitle('Sign in')

  return (
    <div className="flex min-h-svh flex-col">
      <LogoBar />
      <main className="grid flex-1 max-md:content-start md:grid-cols-[minmax(0,6fr)_5fr]">
        <Tiles />
        <div className="max-w-160 self-center px-5 pt-7.5 pb-9 md:py-10 md:px-[clamp(1.25rem,6vw,5.625rem)]">
          <h1 className="text-[clamp(2.75rem,6.4vw,5rem)] leading-[1.1]">
            {invited ? (
              'You’ve been invited to a group'
            ) : (
              <>
                Share costs. <span className="block">End up square.</span>
              </>
            )}
          </h1>
          <p className="mt-4.5 mb-7 text-[1.1875rem] text-pretty">
            {invited
              ? 'Create an account or sign in to join it. FairShare keeps track of what you spend together and who owes whom.'
              : 'Add what you spend together, see who owes whom, and pay each other back with proof.'}
          </p>
          {problem && (
            <Notice role="alert" tone="problem" className="mb-6.5 md:px-5">
              {problem}
            </Notice>
          )}
          <div className="flex flex-wrap gap-2.5">
            <Button
              size="lg"
              className="max-md:grow"
              disabled={opening !== undefined}
              onClick={() => onOpen('create')}
            >
              {opening === 'create' ? 'Opening…' : 'Create account'}
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="max-md:grow"
              disabled={opening !== undefined}
              onClick={() => onOpen('sign-in')}
            >
              {opening === 'sign-in' ? 'Opening…' : 'Sign in'}
            </Button>
          </div>
          {invited && (
            <p className="mt-6.5 max-w-[48ch] text-muted-foreground">
              New here? If you confirm your email on another device, open the
              invite link again afterwards.
            </p>
          )}
        </div>
      </main>
    </div>
  )
}

const tiles = [
  { shape: 'quarter', className: 'block-you', fill: 'fill-you-shape' },
  { shape: 'circle', className: 'block-other', fill: 'fill-other-shape' },
  { shape: 'domes', className: 'block-waiting', fill: 'fill-waiting-shape' },
  { shape: 'arch', className: 'block-you', fill: 'fill-you-shape' },
]

function Tiles() {
  return (
    <div
      aria-hidden="true"
      className="grid h-24 grid-cols-4 gap-1 md:order-1 md:h-auto md:grid-cols-2 md:pl-1"
    >
      {tiles.map(({ shape, className, fill }) => (
        <div key={shape} className={`relative overflow-hidden ${className}`}>
          <ShapeArt
            shape={shapes.find(({ name }) => name === shape)!}
            className={`absolute right-0 bottom-0 h-[86%] ${fill}`}
          />
        </div>
      ))}
    </div>
  )
}
