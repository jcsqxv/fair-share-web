import { useState } from 'react'
import { Link } from 'react-router'

import type { components } from '@/api/schema'
import { ErrorReference } from '@/components/ErrorReference'
import { Section } from '@/components/Section'
import { ShowMore } from '@/components/ShowMore'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { formatBalance, shownBalance } from '@/money/money'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import { askMessage } from '@/sharing/messages'
import { SendMessage } from '@/sharing/SendMessage'
import { Hint } from '@/tour/Hint'
import { useGroupHint } from '@/tour/useNeedsTour'
import { ActionWord } from './ActionWord'
import { paymentState } from './paymentState'
import { withPayments, type PlannedPayment } from './standing'
import { useAllPayments } from './useBalances'
import { usePeople } from './usePeople'

const STEP = 6

const numbers = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six']

type ToSettleProps = {
  groupId: string
  plan: readonly components['schemas']['SimplifiedPaymentDTO'][]
  currency: string
}

/** The payments that would leave nobody owing anything. */
export function ToSettle({ groupId, plan, currency }: ToSettleProps) {
  const { you } = usePeople(groupId)
  const payments = useAllPayments(groupId)
  const [most, setMost] = useState(STEP)

  if (plan.length === 0) {
    return (
      <Section title="To settle">
        <p>Everyone is square. There’s nothing to pay.</p>
      </Section>
    )
  }
  const planned = withPayments(plan, payments.data ?? [], you)
  const shown = planned.slice(0, most)
  return (
    <Section title="To settle">
      <p className="-mt-2 mb-3.5 text-muted-foreground">
        {numbers[plan.length] ?? plan.length}{' '}
        {plan.length === 1 ? 'payment' : 'payments'} and everyone is square.
      </p>
      {payments.isLoadingError && (
        <Notice
          role="alert"
          tone="problem"
          className="mb-1"
          action={
            <Button variant="outline" onClick={() => void payments.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn’t check what is already paid.
          <ErrorReference error={payments.error} />
        </Notice>
      )}
      <ul className="grid gap-1">
        {shown.map((one) => (
          <li key={`${one.payerId} ${one.recipientId}`} className="grid">
            <PlannedBlock
              groupId={groupId}
              planned={one}
              currency={currency}
              amounts={plan.map(({ amount }) => amount)}
              knowsPaid={payments.data !== undefined}
            />
          </li>
        ))}
      </ul>
      <ShowMore
        shown={shown.length}
        total={planned.length}
        first={STEP}
        onMore={() => setMost(most + STEP)}
        onLess={() => setMost(STEP)}
      />
      <WorkedOutLink groupId={groupId} />
    </Section>
  )
}

function WorkedOutLink({ groupId }: { groupId: string }) {
  const hint = useGroupHint(groupId, 'hint-worked-out')
  return (
    <div className="mt-2.5">
      <Link
        to={`/groups/${groupId}/balances/worked-out`}
        className="inline-flex min-h-11 items-center underline underline-offset-4 hover:decoration-2"
      >
        See how this was worked out
      </Link>
      {hint && <Hint name="hint-worked-out" className="mt-2" />}
    </div>
  )
}

const tones = {
  other: 'block-other',
  waiting: 'block-waiting',
  problem: 'block-problem',
}

type PlannedBlockProps = {
  groupId: string
  planned: PlannedPayment
  currency: string
  /** Those of the whole plan, so that all of them look alike. */
  amounts: readonly number[]
  knowsPaid: boolean
}

function PlannedBlock({
  groupId,
  planned: {
    payerId,
    payerName,
    recipientId,
    recipientName,
    amount,
    payment,
    isOpenBack,
  },
  currency,
  amounts,
  knowsPaid,
}: PlannedBlockProps) {
  const { you, shapes, nameOf, nameForAll, sentence } = usePeople(groupId)
  const { group, canChange } = useGroup(groupId)
  const { members } = useMembers(groupId)
  useHidden()
  const youReceive = recipientId === you
  // Before it's known what was paid, it could be paid twice.
  const canPay = canChange && knowsPaid
  const { label, tone, action } = paymentState({
    amount,
    currency,
    payment,
    payer: nameOf(payerId, payerName),
    recipient: nameOf(recipientId, recipientName),
    youPay: payerId === you,
    youReceive,
    canChange: canPay,
  })
  const to = payment
    ? `/groups/${groupId}/settlements/${payment.id}`
    : action === 'Pay'
      ? `/groups/${groupId}/settle?to=${recipientId}`
      : undefined
  const asked =
    youReceive && canPay && !payment && !isOpenBack
      ? nameForAll(payerId, payerName)
      : undefined
  const text = (one: number) => formatBalance(one, currency, amounts)
  // Beside the longest of them, a phone has no room left for the names.
  const isLong =
    Math.max(
      ...amounts.map((one) => shownBalance(one, currency, amounts).length),
    ) > 6

  const content = (
    <>
      <Avatar
        shape={shapes.get(payerId)}
        tone={tone}
        className="size-11 max-md:self-start"
      />{' '}
      <span className="min-w-0 wrap-anywhere">
        <span className="block text-[min(1.1875rem,8.5vw)] leading-snug font-medium">
          {sentence({ id: payerId, name: payerName }, ['owe', 'owes'], {
            id: recipientId,
            name: recipientName,
          })}
        </span>{' '}
        {heard(label)}
      </span>{' '}
      <span
        className={`text-[min(2rem,10vw)] leading-none font-black tracking-[-0.03em] wrap-anywhere md:text-right md:text-[min(2rem,6*var(--page-part))] md:whitespace-nowrap ${isLong ? 'max-md:col-start-2 max-md:text-[min(1.5rem,7.5vw)]' : ''}`}
      >
        <span className="sr-only">{currency} </span>
        {heard(text(amount))}
      </span>{' '}
      {(to || asked) && (
        <span className="max-md:col-start-2 md:justify-self-end">
          <ActionWord spoken={asked && `${asked} to pay`}>
            {asked ? 'Ask' : (action ?? 'See it')}
          </ActionWord>
        </span>
      )}
    </>
  )
  const look = `grid min-h-19 grid-cols-[--spacing(11)_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1.5 px-4 py-3 md:grid-cols-[--spacing(11)_minmax(0,1fr)_auto_4.5rem] ${tones[tone]}`
  if (asked && group.data) {
    return (
      <SendMessage
        trigger={
          <button
            type="button"
            className={`${look} pressable cursor-pointer text-left -outline-offset-6`}
          >
            {content}
          </button>
        }
        title={`Ask ${asked} to pay`}
        message={askMessage({
          groupId,
          groupName: group.data.name,
          amount,
          currency,
          payerName: asked,
          recipientId: you,
        })}
        hint="You send it yourself. FairShare doesn’t message anyone for you."
        phone={members.data?.find((one) => one.userId === payerId)?.phoneNumber}
      />
    )
  }
  if (!to) return <div className={look}>{content}</div>
  return (
    <Link to={to} className={`${look} pressable -outline-offset-6`}>
      {content}
    </Link>
  )
}
