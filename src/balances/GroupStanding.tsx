import type { ReactNode } from 'react'
import { ChevronRightIcon } from 'lucide-react'
import { Link } from 'react-router'

import type { Shape } from '@/account/shapes'
import { useAccount } from '@/account/useAccount'
import { ShapeArt } from '@/components/ShapeArt'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { BlockAmount } from '@/money/BlockAmount'
import { formatBalance } from '@/money/money'
import { openPayment, plannedWith, type PersonalBalance } from './standing'
import { useBalances, useOwnPayments } from './useBalances'

/** With more people, the last block is for everyone who has none. */
const MOST_BLOCKS = 3

const blocks = 'flex flex-wrap gap-1 md:min-h-55 md:flex-nowrap'
const ownSize = 'min-h-37.5 min-w-0 grow basis-full md:grow-[1.6] md:basis-0'
const personSize =
  'min-h-32.5 min-w-0 grow basis-[calc(50%-0.25rem)] md:basis-0'

/** Where the person stands in a group, and with each of the others. */
export function GroupStanding({ groupId }: { groupId: string }) {
  const account = useAccount()
  const balances = useBalances(groupId)
  const payments = useOwnPayments(groupId)
  const { canChange } = useGroup(groupId)
  const { shapes } = useMembers(groupId)
  const you = account.data?.id

  if (balances.isLoadingError) {
    return (
      <Notice
        role="alert"
        tone="problem"
        action={
          <Button variant="outline" onClick={() => void balances.refetch()}>
            Try again
          </Button>
        }
      >
        Couldn’t load the balances.
      </Notice>
    )
  }
  if (!balances.data || !you) {
    return (
      <div role="status">
        <span className="sr-only">Loading the balances…</span>
        <div className={blocks} aria-hidden="true">
          <div className={`bg-settled ${ownSize}`} />
          <div className={`bg-muted ${personSize}`} />
          <div className={`bg-muted ${personSize}`} />
        </div>
      </div>
    )
  }

  const { currency, totalOwed, totalOwing, simplified } = balances.data
  const total = totalOwed - totalOwing
  const paymentWith = ({ userId, amount }: PersonalBalance) =>
    amount < 0
      ? openPayment(payments.data ?? [], you, userId)
      : openPayment(payments.data ?? [], userId, you)

  // Whoever has a payment to look at comes first, or they could be left out.
  const everyone = plannedWith(simplified, you).toSorted(
    (a, b) => Number(!!paymentWith(b)) - Number(!!paymentWith(a)),
  )
  const shown = everyone.slice(
    0,
    everyone.length > MOST_BLOCKS ? MOST_BLOCKS - 1 : MOST_BLOCKS,
  )
  const rest = everyone.slice(shown.length)
  const restAmount = rest.reduce((sum, { amount }) => sum + amount, 0)

  const beside = [total, ...everyone.map(({ amount }) => amount)]
  const alike = [...shown.map(({ amount }) => amount), restAmount].map(Math.abs)
  const amountOf = (amount: number) => (
    <BlockAmount
      minorUnits={Math.abs(amount)}
      currency={currency}
      beside={beside}
      alike={alike}
      size="person"
      hideCurrency
    />
  )

  const toBalances = `/groups/${groupId}/balances`
  /** What a block says and leads to, for each way things can stand. */
  const describe = (person: PersonalBalance): Standing => {
    const youOwe = person.amount < 0
    const payment = paymentWith(person)
    if (!payments.data) {
      return { label: youOwe ? 'You owe' : 'Owes you', to: toBalances }
    }
    if (!payment) {
      if (!youOwe) return { label: 'Not paid', to: toBalances }
      return canChange
        ? {
            label: 'You haven’t paid',
            action: 'Pay',
            to: `/groups/${groupId}/settle?to=${person.userId}`,
          }
        : { label: 'You haven’t paid', to: toBalances }
    }
    const to = `/groups/${groupId}/settlements/${payment.id}`
    if (payment.status === 'DISPUTED') {
      return {
        label: 'Didn’t arrive',
        tone: 'problem',
        action: youOwe && canChange ? 'Fix' : undefined,
        to,
      }
    }
    if (youOwe) return { label: 'Waiting for an answer', tone: 'waiting', to }
    return {
      label:
        payment.amount === person.amount
          ? 'Says it’s paid'
          : `Says ${formatBalance(payment.amount, currency)} is paid`,
      tone: 'waiting',
      action: canChange ? 'Check' : undefined,
      to,
    }
  }

  return (
    <section aria-label="Balances">
      <div className={blocks}>
        <OwnBlock
          total={total}
          currency={currency}
          beside={beside}
          shape={shapes.get(you)}
          to={toBalances}
        />
        {shown.map((person) => (
          <PersonBlock
            key={person.userId}
            name={person.name}
            shape={shapes.get(person.userId)}
            {...describe(person)}
          >
            {amountOf(person.amount)}
          </PersonBlock>
        ))}
        {rest.length > 0 && (
          <PersonBlock
            name={`${rest.length} more`}
            label={restAmount < 0 ? 'You owe them' : 'Not paid'}
            to={toBalances}
          >
            {amountOf(restAmount)}
          </PersonBlock>
        )}
      </div>
      {payments.isLoadingError && (
        <Notice
          role="alert"
          tone="problem"
          className="mt-1"
          action={
            <Button variant="outline" onClick={() => void payments.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn’t load the payments.
        </Notice>
      )}
    </section>
  )
}

const block =
  'relative flex flex-col justify-between gap-3.5 overflow-hidden px-4 py-3.5 md:px-6 md:py-5'
const pressed = 'pressable -outline-offset-6'
const art = 'absolute right-0 bottom-0 aspect-square h-[72%]'

type OwnBlockProps = {
  total: number
  currency: string
  beside: readonly number[]
  shape: Shape | undefined
  to: string
}

function OwnBlock({ total, currency, beside, shape, to }: OwnBlockProps) {
  const content = (
    <>
      {shape && (
        <ShapeArt
          shape={shape}
          className={`${art} ${total > 0 ? 'fill-you-shape' : total < 0 ? 'fill-other-shape' : 'fill-settled-shape'}`}
        />
      )}
      <span className="relative text-[1.1875rem] font-medium">
        {total > 0 ? 'You are owed' : total < 0 ? 'You owe' : 'You’re square'}
      </span>{' '}
      <span className="relative">
        <BlockAmount
          minorUnits={Math.abs(total)}
          currency={currency}
          beside={beside}
          size="own"
        />
      </span>
    </>
  )
  const look = `${block} ${ownSize} max-md:pl-5 md:pl-10`
  // Nothing to look into, so nothing to press.
  if (total === 0) return <div className={`${look} bg-settled`}>{content}</div>
  return (
    <Link
      to={to}
      className={`${look} ${pressed} ${total > 0 ? 'block-you' : 'block-other'}`}
    >
      {content}
    </Link>
  )
}

const tones = {
  other: { block: 'block-other', art: 'fill-other-shape' },
  waiting: { block: 'block-waiting', art: 'fill-waiting-shape' },
  problem: { block: 'block-problem', art: 'fill-problem-shape' },
}

type Standing = {
  label: string
  tone?: keyof typeof tones
  /** What the person can do about it, in a word. */
  action?: string | undefined
  to: string
}

type PersonBlockProps = Standing & {
  name: string
  /** Missing for several people. */
  shape?: Shape | undefined
  /** The amount. */
  children: ReactNode
}

function PersonBlock({
  name,
  shape,
  label,
  tone = 'other',
  action,
  to,
  children,
}: PersonBlockProps) {
  return (
    <Link
      to={to}
      className={`${block} ${personSize} ${pressed} ${tones[tone].block}`}
    >
      {shape && (
        <ShapeArt shape={shape} className={`${art} ${tones[tone].art}`} />
      )}
      <span className="relative wrap-anywhere">
        <span className="flex items-start justify-between gap-1 md:gap-2.5">
          <span className="min-w-0 text-[1.1875rem] leading-snug font-medium">
            {name}
          </span>{' '}
          {action && (
            <span className="inline-flex shrink-0 items-center gap-0.75 leading-snug font-bold text-ink md:text-[1.0625rem]">
              {action}
              <ChevronRightIcon
                aria-hidden="true"
                strokeWidth={2.75}
                className="size-4.5"
              />
            </span>
          )}
        </span>{' '}
        {label}
      </span>{' '}
      <span className="relative">{children}</span>
    </Link>
  )
}
