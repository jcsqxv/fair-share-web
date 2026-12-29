import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useParams } from 'react-router'

import type { components } from '@/api/schema'
import { usePageTitle } from '@/app/usePageTitle'
import { ErrorReference } from '@/components/ErrorReference'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { ShowMore } from '@/components/ShowMore'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { ListTools } from '@/lists/ListTools'
import { useChoices } from '@/lists/useChoices'
import { useMost } from '@/lists/useMost'
import { describeFound, hasWords, LONG } from '@/lists/words'
import { formatAmount } from '@/money/money'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import { useSeeing } from '@/tour/useSeen'
import { useBalances, useTotals } from './useBalances'
import { usePeople } from './usePeople'

type MemberTotals = components['schemas']['MemberTotalsDTO']
type Payment = components['schemas']['SimplifiedPaymentDTO']

const STEP = 10

/** Why each member owes or is owed what they do, and who should pay whom. */
export function WorkedOutPage() {
  const { id = '' } = useParams()
  const group = useGroup(id).group.data
  const balances = useBalances(id)
  useSeeing('hint-worked-out')
  usePageTitle(`How it was worked out, ${group?.name ?? 'Group'}`)

  if (balances.isLoadingError) {
    return (
      <ErrorState
        error={balances.error}
        what="the balances"
        onRetry={() => void balances.refetch()}
      />
    )
  }
  if (!balances.data) return <Loading label="Loading the balances…" />
  const { simplified, currency } = balances.data
  return (
    <>
      <PageTitle>How it was worked out</PageTitle>
      <div
        key={id}
        className="grid items-start grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-10 px-5 pt-4 pb-12 md:px-10 @5xl/page:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
      >
        <Totals groupId={id} />
        <Beside>
          <FewestPayments groupId={id} plan={simplified} currency={currency} />
        </Beside>
      </div>
    </>
  )
}

/**
 * Stays in view beside a long list, and scrolls on its own when it has to. On
 * a phone it's simply below.
 */
function Beside({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [scrolls, setScrolls] = useState(false)
  // After each change, as "Show more" makes it longer.
  useLayoutEffect(() => {
    const measure = () => {
      const { scrollHeight = 0, clientHeight = 0 } = box.current ?? {}
      setScrolls(scrollHeight > clientHeight)
    }
    measure()
    window.addEventListener('resize', measure)
    const observer =
      'ResizeObserver' in window ? new ResizeObserver(measure) : undefined
    if (box.current?.firstElementChild) {
      observer?.observe(box.current.firstElementChild)
    }
    return () => {
      window.removeEventListener('resize', measure)
      observer?.disconnect()
    }
  }, [])
  return (
    <div
      ref={box}
      // The arrow keys only scroll what can have focus.
      tabIndex={scrolls ? 0 : undefined}
      role={scrolls ? 'group' : undefined}
      aria-label={scrolls ? 'Fewest payments' : undefined}
      className="-outline-offset-3 [scrollbar-width:thin] @5xl/page:sticky @5xl/page:top-31 @5xl/page:max-h-[calc(100svh-9.25rem)] @5xl/page:overflow-y-auto"
    >
      {children}
    </div>
  )
}

function Totals({ groupId }: { groupId: string }) {
  const { you, shapes } = usePeople(groupId)
  const totals = useTotals(groupId)
  const { query, all, tools } = useChoices()
  const [most, setMost] = useMost(STEP, all)
  const everyone = totals.data?.members ?? []
  const hasTools = everyone.length >= LONG
  const members = everyone
    .filter(
      ({ userId, displayName }) =>
        !hasTools ||
        hasWords(query, displayName, userId === you ? 'you' : null),
    )
    .toSorted((a, b) => Number(b.userId === you) - Number(a.userId === you))
  const shown = members.slice(0, most)
  return (
    <Section title="Where everyone stands">
      {totals.isPending && <Loading label="Loading the figures…" />}
      {totals.isLoadingError && (
        <Notice
          role="alert"
          tone="problem"
          action={
            <Button variant="outline" onClick={() => void totals.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn’t load everyone’s figures.
          <ErrorReference error={totals.error} />
        </Notice>
      )}
      {hasTools && (
        <ListTools
          label="Search members"
          {...tools}
          found={describeFound(members.length, ['member', 'members'], query)}
        />
      )}
      {totals.data && (
        <ul className="border-b empty:hidden">
          {shown.map((member) => (
            <MemberRow
              key={member.userId}
              member={member}
              currency={totals.data.currency}
              isYou={member.userId === you}
            >
              <Avatar
                shape={shapes.get(member.userId)}
                tone={member.userId === you ? 'you' : 'other'}
                className="size-11"
              />
            </MemberRow>
          ))}
        </ul>
      )}
      <ShowMore
        shown={shown.length}
        total={members.length}
        first={STEP}
        onMore={() => setMost(most + STEP)}
        onLess={() => setMost(STEP)}
      />
    </Section>
  )
}

type MemberRowProps = {
  member: MemberTotals
  currency: string
  isYou: boolean
  /** Their shape. */
  children: ReactNode
}

function MemberRow({ member, currency, isYou, children }: MemberRowProps) {
  useHidden()
  const { balance, paid, share, sent, received, paidOnHold, shareOnHold } =
    member
  const back = sent - received
  const figures = [
    ['Paid', paid],
    [isYou ? 'Your part' : 'Their part', share],
    [back >= 0 ? 'Already paid back' : 'Already received', back],
    [
      balance > 0
        ? isYou
          ? 'You are owed'
          : 'Is owed'
        : balance < 0
          ? isYou
            ? 'You owe'
            : 'Owes'
          : 'Left',
      balance,
    ],
  ] as const
  return (
    <li
      className={`border-t ${isYou ? 'bg-background @5xl/page:sticky @5xl/page:top-31 @5xl/page:z-2 @5xl/page:border-b @5xl/page:[&+li]:border-t-0' : ''}`}
    >
      <div className="flex min-h-15 items-center gap-4 py-2 text-lg leading-tight font-medium">
        {children}
        <span className="min-w-0 wrap-anywhere">
          {isYou ? 'You' : member.displayName}
          {member.status !== 'ACTIVE' && ' (left)'}
        </span>
      </div>
      <dl className="mb-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(6.25rem,35%)),1fr))] gap-x-4.5 gap-y-2.5 pl-15 sm:grid-cols-4">
        {figures.map(([term, amount], index) => (
          <div key={term} className="min-w-0">
            <dt className="text-muted-foreground">{term}</dt>
            <dd
              className={`text-lg wrap-anywhere ${index === 3 ? 'font-bold' : ''}`}
            >
              {heard(formatAmount(Math.abs(amount), currency))}
            </dd>
          </div>
        ))}
        {(paidOnHold > 0 || shareOnHold > 0) && (
          <div className="col-span-full min-w-0">
            <dt className="text-muted-foreground">On hold, not counted</dt>
            <dd className="text-lg wrap-anywhere">
              {heard(
                [
                  paidOnHold > 0 &&
                    `${formatAmount(paidOnHold, currency)} paid`,
                  shareOnHold > 0 &&
                    `${formatAmount(shareOnHold, currency)} of ${isYou ? 'your' : 'their'} part`,
                ]
                  .filter(Boolean)
                  .join(', '),
              )}
            </dd>
          </div>
        )}
      </dl>
    </li>
  )
}

type FewestPaymentsProps = {
  groupId: string
  plan: readonly Payment[]
  currency: string
}

function FewestPayments({ groupId, plan, currency }: FewestPaymentsProps) {
  const { you, shapes, sentence } = usePeople(groupId)
  const [most, setMost] = useState(STEP)
  useHidden()
  const shown = plan.slice(0, most)
  return (
    <Section title="Fewest payments">
      {plan.length === 0 ? (
        <p>Everyone is square.</p>
      ) : (
        <>
          <p className="-mt-2 mb-3">
            Whoever owes the most pays whoever is owed the most, until nobody
            owes anything.
          </p>
          <ul className="border-b">
            {shown.map((one) => (
              <li
                key={`${one.payerUserId} ${one.recipientUserId}`}
                className="flex min-h-19 items-center gap-x-4 gap-y-1.5 border-t py-2.5 flex-wrap"
              >
                <Avatar
                  shape={shapes.get(one.payerUserId)}
                  tone={one.payerUserId === you ? 'you' : 'other'}
                  className="size-11"
                />
                <span className="min-w-0 flex-1 text-lg leading-[1.3] font-medium wrap-anywhere basis-[3.5rem]">
                  {sentence(
                    { id: one.payerUserId, name: one.payerDisplayName },
                    ['pay', 'pays'],
                    { id: one.recipientUserId, name: one.recipientDisplayName },
                  )}
                </span>{' '}
                <span className="ml-auto text-xl font-medium">
                  {heard(formatAmount(one.amount, currency))}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <ShowMore
        shown={shown.length}
        total={plan.length}
        first={STEP}
        onMore={() => setMost(most + STEP)}
        onLess={() => setMost(STEP)}
      />
    </Section>
  )
}
