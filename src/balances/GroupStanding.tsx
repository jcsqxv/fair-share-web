import { ViewTransition, type ReactNode } from 'react'
import { Link } from 'react-router'

import type { Shape } from '@/account/shapes'
import { useAccount } from '@/account/useAccount'
import { ErrorReference } from '@/components/ErrorReference'
import { ShapeArt } from '@/components/ShapeArt'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { usePeople } from './usePeople'
import { BlockAmount } from '@/money/BlockAmount'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import { shownBalance } from '@/money/money'
import { ActionWord } from './ActionWord'
import { art, block, groupBlock, ownSize, pressed, row } from './blocks'
import { OwnBlock } from './OwnBlock'
import { paymentState, type PaymentState } from './paymentState'
import { openPayment, plannedWith, type PersonalBalance } from './standing'
import { useBalances, useOwnPayments } from './useBalances'

/** With more people, the last block is for everyone who has none. */
const MOST_BLOCKS = 3

const personSize =
  'min-h-32.5 min-w-0 grow basis-[max(50%-0.25rem,8.5rem)] md:basis-0'

/** Where the person stands in a group, and with each of the others. */
export function GroupStanding({ groupId }: { groupId: string }) {
  const account = useAccount()
  useHidden()
  const balances = useBalances(groupId)
  const payments = useOwnPayments(groupId)
  const { canChange } = useGroup(groupId)
  const { shapes, nameOf } = usePeople(groupId)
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
        <ErrorReference error={balances.error} />
      </Notice>
    )
  }
  if (!balances.data || !you) {
    return (
      <div role="status">
        <span className="sr-only">Loading the balances…</span>
        <div className={`${row} animate-waiting`} aria-hidden="true">
          <ViewTransition {...groupBlock(groupId)}>
            <div className={`bg-settled ${ownSize}`} />
          </ViewTransition>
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
  const alike = [...shown.map(({ amount }) => amount), restAmount].map(
    (amount) => shownBalance(Math.abs(amount), currency, beside),
  )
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
    const youPay = person.amount < 0
    const name = nameOf(person.userId, person.name)
    const title = youPay ? `You owe ${name}` : `${name} owes you`
    const payment = paymentWith(person)
    const state = paymentState({
      amount: Math.abs(person.amount),
      currency,
      payment,
      payer: name,
      recipient: name,
      youPay,
      youReceive: !youPay,
      // Until it's known what was paid, the person could be told to pay twice.
      canChange: canChange && payments.data !== undefined,
    })
    const to = payment
      ? `/groups/${groupId}/settlements/${payment.id}`
      : state.action === 'Pay'
        ? `/groups/${groupId}/settle?to=${person.userId}`
        : toBalances
    return { ...state, title, to }
  }

  return (
    <section aria-label="Balances">
      <div className={row}>
        <OwnBlock
          groupId={groupId}
          total={total}
          currency={currency}
          beside={beside}
          shape={shapes.get(you)}
          to={toBalances}
        />
        {shown.map((person) => (
          <PersonBlock
            key={person.userId}
            shape={shapes.get(person.userId)}
            {...describe(person)}
          >
            {amountOf(person.amount)}
          </PersonBlock>
        ))}
        {rest.length > 0 && (
          <PersonBlock
            title={
              restAmount < 0
                ? `You owe ${rest.length} more people`
                : `${rest.length} more people owe you`
            }
            tone="other"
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
          <ErrorReference error={payments.error} />
        </Notice>
      )}
    </section>
  )
}

const tones = {
  other: { block: 'block-other', art: 'fill-other-shape' },
  waiting: { block: 'block-waiting', art: 'fill-waiting-shape' },
  problem: { block: 'block-problem', art: 'fill-problem-shape' },
}

type Standing = PaymentState & {
  /** Who owes whom. */
  title: string
  to: string
}

type PersonBlockProps = Standing & {
  /** Missing for several people. */
  shape?: Shape | undefined
  /** The amount. */
  children: ReactNode
}

function PersonBlock({
  title,
  shape,
  label,
  tone,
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
          <span className="min-w-0 text-[min(1.1875rem,8.5vw)] leading-snug font-medium">
            {title}
          </span>{' '}
          {action && <ActionWord>{action}</ActionWord>}
        </span>{' '}
        {heard(label)}
      </span>{' '}
      <span className="relative">{children}</span>
    </Link>
  )
}
