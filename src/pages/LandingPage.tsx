import { useEffect, useState, type ComponentProps } from 'react'
import { useAuth } from 'react-oidc-context'

import { shapeNamed } from '@/account/shapes'
import { usePageTitle } from '@/app/usePageTitle'
import { describeSignInError } from '@/auth/describeSignInError'
import type { Form, SignInProps } from '@/auth/SignIn'
import { Amount, Balances, Block } from '@/components/Block'
import { LogoMark } from '@/components/Logo'
import { ShapeArt } from '@/components/ShapeArt'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { LegalLinks } from '@/legal/LegalLinks'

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
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-10 flex h-16 items-center gap-2.5 page-bar border-b bg-background md:gap-6">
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
      <main className="flex-1">
        <div className="grid md:min-h-160 md:grid-cols-[minmax(0,6fr)_5fr]">
          <div className="self-center px-5 pt-8.5 pb-9.5 md:px-10 md:py-10">
            {problem && (
              <Notice role="alert" tone="problem" className="mb-6.5 md:px-5">
                {problem}
              </Notice>
            )}
            <h1 className="text-[clamp(min(2.25rem,12.3vw),12.3vw,3rem)] leading-[1.1] md:text-[clamp(2.75rem,6.4vw,5rem)]">
              Share costs. <span className="block">End up square.</span>
            </h1>
            <p className="mt-4.5 max-w-[30em] text-[1.0625rem] text-pretty md:mt-6 md:text-[1.3125rem]">
              FairShare keeps track of what a group spends, on a trip, in a
              shared flat or on a night out, and works out who owes whom.
            </p>
          </div>
          <p className="sr-only">
            For example, after a weekend in Cape Coast you are owed GHS 150:
            Kofi owes you GHS 60 and Esi owes you GHS 90.
          </p>
          <div aria-hidden="true" className="grid min-h-97 md:pl-1">
            <Balances
              isBig
              intro="For example, after a weekend in Cape Coast"
              owed="150"
              kofi="60"
              esi="90"
            />
          </div>
        </div>
        <section className="px-5 pt-12 pb-13 md:px-10 md:pt-10 md:pb-18">
          <h2 className="text-[min(2rem,10.5vw)] leading-tight md:text-4xl md:leading-tight">
            How it works
          </h2>
          <div className="mt-5 grid gap-x-8 gap-y-14 md:mt-7 md:grid-cols-3">
            {steps.map(({ title, text, Shown }, index) => (
              <div key={title}>
                <div aria-hidden="true" className="grid md:h-63">
                  <Shown />
                </div>
                <h3 className="mt-6.5 text-[min(1.3125rem,8.5vw)] leading-tight">
                  {index + 1}. {title}
                </h3>
                <p className="mt-2 max-w-[24em] text-md text-pretty">{text}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="grid gap-x-18 gap-y-10 page-band bg-muted py-10 md:grid-cols-2 md:py-14">
          {promises.map(({ title, text }) => (
            <div key={title}>
              <h2 className="text-[min(1.625rem,9vw)] leading-[1.15] md:text-[1.75rem]">
                {title}
              </h2>
              <p className="mt-2.5 max-w-[32em] text-md text-pretty md:text-lg">
                {text}
              </p>
            </div>
          ))}
        </section>
        <section className="relative overflow-hidden block-you px-5 py-10 md:px-10 md:py-15">
          <ShapeArt
            shape={shapeNamed('quarter')}
            className="absolute right-0 bottom-0 h-[60%] fill-you-shape md:h-[88%]"
          />
          <div className="relative">
            <h2 className="mb-6 text-[clamp(min(1.75rem,9.2vw),9.2vw,2.25rem)] leading-tight md:text-5xl">
              Start with one group
            </h2>
            <OpenButton
              {...button('last')}
              size="lg"
              className="max-md:w-full"
            />
          </div>
        </section>
      </main>
      <footer className="page-bar border-t py-4">
        <LegalLinks />
      </footer>
    </div>
  )
}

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

const people = [
  { name: 'You', shape: 'quarter', tone: 'you' },
  { name: 'Kofi', shape: 'circle', tone: 'other' },
  { name: 'Esi', shape: 'domes', tone: 'other' },
] as const

const Group = () => (
  <div className="grid grid-rows-[1fr_auto] gap-4.5 max-md:min-h-54">
    <Block
      tone="you"
      shape="quarter"
      shapeClassName="h-[72%]"
      title="Cape Coast weekend"
    />
    <div className="flex flex-wrap gap-x-5.5 gap-y-2">
      {people.map(({ name, shape, tone }) => (
        <span key={name} className="flex items-center gap-2.5 text-md">
          <Avatar shape={shapeNamed(shape)} tone={tone} className="size-8.5" />
          {name}
        </span>
      ))}
    </div>
  </div>
)

const Expenses = () => (
  <div className="grid border-b">
    {[
      ['Hotel', 'You paid', 'GHS 300'],
      ['Fuel', 'Kofi paid', 'GHS 90'],
      ['Dinner', 'Esi paid', 'GHS 60'],
    ].map(([title, paid, amount], index) => (
      <div
        key={title}
        className="flex min-h-19 items-center gap-3.5 border-t text-md"
      >
        <Avatar
          shape={shapeNamed(people[index]!.shape)}
          tone={people[index]!.tone}
          className="size-8.5"
        />
        <div className="flex-1 leading-snug">
          <p className="font-medium">{title}</p>
          <p className="text-base text-muted-foreground">{paid}</p>
        </div>
        <p className="font-bold whitespace-nowrap">{amount}</p>
      </div>
    ))}
  </div>
)

const Payment = () => (
  <div className="grid grid-rows-[1fr_auto] gap-1 max-md:min-h-57">
    <Block
      tone="waiting"
      shape="circle"
      shapeClassName="h-[72%]"
      title="Kofi says they paid you"
    >
      <Amount className="text-[min(3.5rem,90px)] md:text-[3.75rem]">60</Amount>
    </Block>
    <Block tone="settled" title="You and Kofi are square" />
  </div>
)

const steps = [
  {
    title: 'Make a group',
    text: 'Invite people with a link. Each trip, flat or event gets a group of its own.',
    Shown: Group,
  },
  {
    title: 'Add what each person paid',
    text: 'Split it equally or by exact amounts. FairShare adds it up and finds the fewest payments.',
    Shown: Expenses,
  },
  {
    title: 'Pay each other back',
    text: 'Add a reference or a photo as proof. It counts once the other person says it arrived.',
    Shown: Payment,
  },
]

const promises = [
  {
    title: 'FairShare never moves your money',
    text: 'You pay each other the way you always do: mobile money, bank or cash. FairShare keeps the record.',
  },
  {
    title: 'Only your group sees your group',
    text: 'People outside it can’t see its expenses, payments or photos, even if they use FairShare too.',
  },
]
