import { ViewTransition } from 'react'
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
import { useHidden } from '@/money/hidden'
import { ActionWord } from './ActionWord'
import { art, block, groupBlock, ownSize, pressed, row } from './blocks'
import { OwnBlock } from './OwnBlock'
import { ownStanding, plannedWith, type PaymentNotice } from './standing'
import { useBalances, useOwnPayments } from './useBalances'

const secondSize = 'min-h-32.5 min-w-0 grow basis-full md:basis-0'
const personSize =
  'min-h-32.5 min-w-0 grow basis-[max(50%-0.25rem,8.5rem)] md:basis-0'

/** Where the person stands in a group, and a payment that is under way. */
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
  // Both, so that nothing jumps.
  if (!balances.data || !you || (!payments.data && !payments.isLoadingError)) {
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
  const { notice, canPay } = ownStanding(payments.data, you, {
    total,
    canChange,
  })
  const others = plannedWith(simplified, you)
    .filter(({ amount }) => (total > 0 ? amount > 0 : amount < 0))
    .map(({ userId, name }) => nameOf(userId, name))
  const beside = notice ? [total, notice.payment.amount] : [total]
  const otherIn = ({ kind, payment }: PaymentNotice) => {
    const { id, displayName } =
      kind === 'check' ? payment.payer : payment.recipient
    return { name: nameOf(id, displayName), shape: shapes.get(id) }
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
          to={`/groups/${groupId}/balances`}
          people={
            total !== 0 && others.length > 0
              ? `${total > 0 ? 'by' : 'to'} ${listed(others)}`
              : undefined
          }
          canPay={canPay}
        />
        {notice && (
          <NoticeBlock
            {...notice}
            to={`/groups/${groupId}/settlements/${notice.payment.id}`}
            beside={beside}
            {...otherIn(notice)}
          />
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

/** "Kofi", "Kofi and Esi", or "Kofi and 3 others". */
const listed = ([first, ...rest]: string[]) =>
  rest.length === 0
    ? first
    : `${first} and ${rest.length === 1 ? rest[0] : `${rest.length} others`}`

const notices = {
  fix: {
    title: (name: string) => `${name} didn’t get your payment`,
    action: 'Fix',
    block: 'block-problem',
    art: 'fill-problem-shape',
  },
  check: {
    title: (name: string) => `${name} says they paid you`,
    action: 'Check',
    block: 'block-waiting',
    art: 'fill-waiting-shape',
  },
  waiting: {
    title: (name: string) => `Waiting for ${name} to check your payment`,
    action: undefined,
    block: 'block-waiting',
    art: 'fill-waiting-shape',
  },
}

type NoticeBlockProps = PaymentNotice & {
  /** The other person in the payment. */
  name: string
  shape: Shape | undefined
  beside: readonly number[]
  to: string
}

function NoticeBlock({
  kind,
  payment,
  name,
  shape,
  beside,
  to,
}: NoticeBlockProps) {
  const { title, action, block: tone, art: fill } = notices[kind]
  return (
    <Link to={to} className={`${block} ${secondSize} ${pressed} ${tone}`}>
      {shape && <ShapeArt shape={shape} className={`${art} ${fill}`} />}
      <span className="relative flex items-start justify-between gap-2.5">
        <span className="min-w-0 text-[min(1.1875rem,8.5vw)] leading-snug font-medium wrap-anywhere">
          {title(name)}
        </span>{' '}
        {action && <ActionWord>{action}</ActionWord>}
      </span>{' '}
      {kind !== 'waiting' && (
        <span className="relative">
          <BlockAmount
            minorUnits={payment.amount}
            currency={payment.currency}
            beside={beside}
            size="person"
            hideCurrency
          />
        </span>
      )}
    </Link>
  )
}
