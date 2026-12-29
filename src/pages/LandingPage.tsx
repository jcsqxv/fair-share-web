import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'
import { ArrowDown } from 'lucide-react'
import { useAuth } from 'react-oidc-context'
import { ScrollRestoration } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { describeSignInError } from '@/auth/describeSignInError'
import type { Form, SignInProps } from '@/auth/SignIn'
import { LogoMark } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { LegalLinks } from '@/legal/LegalLinks'
import { nth } from './landing/nth'
import {
  Block,
  Expenses,
  Group,
  Payment,
  Weekend,
  WhoOwes,
} from './landing/Pictures'
import { runStage } from './landing/stage'
import './landing/landing.css'

/** What FairShare is, for anyone who isn't signed in. */
export function LandingPage({ opening, onOpen }: SignInProps) {
  const { error } = useAuth()
  const problem = error && describeSignInError(error)
  const [pressed, setPressed] = useState<'sign-in' | 'create' | 'last'>()
  const button = (name: NonNullable<typeof pressed>) => ({
    form: name === 'sign-in' ? name : ('create' as const),
    isPressed: pressed === name,
    opening,
    onOpen: (form: Form) => {
      setPressed(name)
      onOpen(form)
    },
  })
  usePageTitle('Share costs and see who owes whom')

  // The button may be far below the notice that says it didn't work.
  useEffect(() => {
    if (problem) window.scrollTo({ top: 0 })
  }, [error, problem])

  return (
    <>
      <Moving>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2.5 border-b bg-background px-(--side) md:gap-6">
          <span className="mr-auto inline-flex h-[max(--spacing(7),1.5em)] min-w-0 flex-wrap items-center gap-2.5 overflow-hidden text-[min(1.3125rem,6.6vw)] font-black tracking-tight">
            <LogoMark className="size-7" />
            {/* Gone where both buttons need its place. */}
            <span className="max-[24.375rem]:sr-only">FairShare</span>
          </span>
          <OpenButton
            {...button('sign-in')}
            variant="link"
            className="min-h-11 px-0 text-[min(1rem,5.5vw)] no-underline hover:underline disabled:bg-transparent"
          />
          <OpenButton
            {...button('create')}
            className="min-h-11 px-3 text-[min(1rem,5.5vw)] md:px-5"
          />
        </header>
        <main>
          <div className="lp-story">
            <div className="lp-stage">
              <section className="lp-panel" style={nth(0)}>
                <div className="lp-text">
                  <div>
                    {problem && (
                      <Notice role="alert" tone="problem" className="mb-6.5">
                        {problem}
                      </Notice>
                    )}
                    <h1>
                      Share costs. <span className="block">End up square.</span>
                    </h1>
                    <p>
                      FairShare keeps track of what a group spends, on a trip,
                      in a shared flat or on a night out, and works out who owes
                      whom.
                    </p>
                    <GoButton className="lp-cue">See how it works</GoButton>
                  </div>
                </div>
                <p className="sr-only">
                  For example, after a weekend in Cape Coast you are owed GHS
                  150: Kofi owes you GHS 60 and Esi owes you GHS 90.
                </p>
                <Picture>
                  <Weekend />
                </Picture>
              </section>
              {steps.map(({ title, text, example, Shown }, index) => (
                <section
                  key={title}
                  id={index === 0 ? 'how-it-works' : undefined}
                  className="lp-panel"
                  style={nth(index + 1)}
                >
                  <div className="lp-text">
                    <div>
                      <p className="lp-number">
                        {index + 1} of {steps.length}
                      </p>
                      <h2>{title}</h2>
                      <p>{text}</p>
                    </div>
                  </div>
                  <p className="sr-only">{example}</p>
                  <Picture>
                    <Shown />
                  </Picture>
                </section>
              ))}
              <div className="lp-way">
                <div role="img" aria-label="Part 1 of 5" className="lp-pips">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <i key={i} style={nth(i)} />
                  ))}
                </div>
                <GoButton>
                  <span className="lp-label">See how it works</span>
                </GoButton>
              </div>
            </div>
          </div>
          <div tabIndex={-1} className="lp-after outline-none">
            <div className="lp-two">
              {promises.map(({ title, text, tone, shape }) => (
                <Block key={title} tone={tone} shape={shape}>
                  <h2>{title}</h2>
                  <p>{text}</p>
                </Block>
              ))}
            </div>
            <Block tone="you" shape="You" className="lp-end">
              <h2>Start with one group</h2>
              <OpenButton
                {...button('last')}
                size="lg"
                className="max-md:w-full"
              />
            </Block>
          </div>
        </main>
        <footer className="border-t px-(--side) py-4">
          <LegalLinks />
        </footer>
      </Moving>
      {/* After what moves, whose height it needs to go back to a place. */}
      {/* An anchor gets a key of its own: it has the first page's otherwise,
          and would go back to where that was left. */}
      <ScrollRestoration getKey={({ key, hash }) => key + hash} />
    </>
  )
}

function Moving({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => runStage(root.current!), [])
  return (
    <div ref={root} className="lp flex min-h-svh flex-col">
      {children}
    </div>
  )
}

const Picture = ({ children }: { children: ReactNode }) => (
  <div aria-hidden="true" className="lp-picture">
    <div className="lp-backdrop" />
    {children}
  </div>
)

/** An arrow with what it leads to beside it. */
const GoButton = ({
  className = '',
  children,
}: {
  className?: string
  children: ReactNode
}) => (
  <Button
    type="button"
    variant="link"
    className={`lp-go justify-start gap-4 px-0 text-left text-[clamp(1.0625rem,1.05vw,1.5rem)] no-underline ${className}`}
  >
    <span className="lp-arrow">
      <ArrowDown aria-hidden="true" />
    </span>
    {children}
  </Button>
)

const labels: Record<Form, string> = {
  create: 'Create account',
  'sign-in': 'Sign in',
}

type OpenButtonProps = SignInProps &
  Pick<ComponentProps<typeof Button>, 'variant' | 'size' | 'className'> & {
    form: Form
    /** Two of them open the same form, and only the pressed one says so. */
    isPressed: boolean
  }

/** Leads to one of Keycloak's forms. Keeps its width while that opens. */
function OpenButton({
  form,
  isPressed,
  opening,
  onOpen,
  ...props
}: OpenButtonProps) {
  const isBusy = isPressed && opening !== undefined
  return (
    <Button
      {...props}
      disabled={opening !== undefined}
      onClick={() => onOpen(form)}
    >
      <span className="grid justify-items-center *:[grid-area:1/1]">
        <span aria-hidden={isBusy} className={isBusy ? 'invisible' : ''}>
          {labels[form]}
        </span>
        {isBusy && <span>Opening…</span>}
      </span>
    </Button>
  )
}

const steps = [
  {
    title: 'Make a group',
    text: 'Invite people with a link. Each trip, flat or event gets a group of its own.',
    example:
      'For example, Cape Coast weekend, 3 people, in Ghanaian cedi: you made the group, and Kofi and Esi joined with the link.',
    Shown: Group,
  },
  {
    title: 'Add what each person paid',
    text: 'Split it equally or by exact amounts, with a photo of the receipt if you like.',
    example:
      'For example, you paid 300.00 for the hotel, Kofi paid 90.00 for fuel and Esi paid 60.00 for dinner. That is GHS 450 together, or GHS 150 each.',
    Shown: Expenses,
  },
  {
    title: 'See who owes whom',
    text: 'FairShare adds it up and finds the fewest payments, so nobody has to do the maths.',
    example:
      'For example, you paid 300 and 150 was your own part, so you are owed GHS 150. Kofi paid 90 of 150 and owes you GHS 60, and Esi paid 60 of 150 and owes you GHS 90.',
    Shown: WhoOwes,
  },
  {
    title: 'Pay each other back',
    text: 'Add a reference or a photo as proof. It counts once the other person says it arrived.',
    example:
      'For example, Kofi says they paid you GHS 60 by mobile money. Once you say it arrived, you and Kofi are square, and you are owed GHS 90, by Esi.',
    Shown: Payment,
  },
]

const promises = [
  {
    title: 'FairShare never moves your money',
    text: 'You pay each other the way you always do: mobile money, bank or cash. FairShare keeps the record.',
    tone: 'quiet',
    shape: 'Esi',
  },
  {
    title: 'Only your group sees your group',
    text: 'People outside it can’t see its expenses, payments or photos, even if they use FairShare too.',
    tone: 'settled',
    shape: 'Kofi',
  },
] as const
