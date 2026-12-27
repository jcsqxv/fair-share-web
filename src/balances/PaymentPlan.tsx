import { Link } from 'react-router'

import type { Shape } from '@/account/shapes'
import { Section } from '@/components/Section'
import { ShapeArt } from '@/components/ShapeArt'
import { Button } from '@/components/ui/button'
import type { Person } from '@/expenses/draft'
import { formatMoney } from '@/money/money'
import type { PlannedPayment } from './standing'

type PaymentsProps = {
  groupId: string
  payments: readonly PlannedPayment[]
  currency: string
  people: ReadonlyMap<string, Person>
  shapes: ReadonlyMap<string, Shape>
  /** Without it, a payment could be recorded twice. */
  knowsRecorded: boolean
  isArchived: boolean
}

const numbers = [
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
]

/** Who pays whom to settle the group. */
export function PaymentPlan({
  groupName,
  ...rest
}: PaymentsProps & { groupName: string }) {
  const count = rest.payments.length
  return (
    <Section
      title={`${numbers[count - 1] ?? count} ${count === 1 ? 'payment settles' : 'payments settle'} ${groupName}`}
    >
      <p className="-mt-2 mb-5.5 text-[1.0625rem] text-muted-foreground">
        Debts are combined to keep payments few. Only the person paying can
        record one.
      </p>
      <Payments {...rest} />
    </Section>
  )
}

/** Payments recorded before the plan changed, or that it never had. */
export function OtherPayments(props: PaymentsProps) {
  if (props.payments.length === 0) return null
  return (
    <Section title="Other recorded payments">
      <p className="-mt-2 mb-5.5 text-[1.0625rem] text-muted-foreground">
        Waiting for an answer, but not part of what’s left to settle.
      </p>
      <Payments {...props} />
    </Section>
  )
}

function Payments({ payments, ...rest }: PaymentsProps) {
  return (
    <ul className="flex flex-col gap-6.5">
      {payments.map((payment) => (
        <li key={`${payment.payerId} ${payment.recipientId}`}>
          <PaymentBar payment={payment} {...rest} />
          <PaymentStatus payment={payment} {...rest} />
        </li>
      ))}
    </ul>
  )
}

type OnePaymentProps = Omit<PaymentsProps, 'payments'> & {
  payment: PlannedPayment
}

function PaymentBar({ payment, currency, people, shapes }: OnePaymentProps) {
  const payer = people.get(payment.payerId)
  const recipient = people.get(payment.recipientId)
  const [payerBlock, payerFill] = payer?.isYou
    ? ['block-you', 'bg-you-icon']
    : payment.recorded
      ? ['block-waiting', 'bg-waiting-icon']
      : ['block-other', 'bg-other-icon']
  const [recipientBlock, recipientFill] = recipient?.isYou
    ? ['block-you', 'bg-you-icon']
    : ['block-other', 'bg-other-icon']
  return (
    <div className="flex gap-1 text-[1.0625rem] leading-tight font-bold tracking-tight">
      <span className={`flex min-w-0 flex-2 ${payerBlock}`}>
        <Mark shape={shapes.get(payment.payerId)} className={payerFill} />
        <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 px-2.5 py-1.5">
          <span className="min-w-0 wrap-anywhere">
            {nameOf(payer)} {payer?.isYou ? 'pay' : 'pays'}
          </span>
          <span className="font-extrabold">
            {formatMoney(payment.amount, currency)}
          </span>
        </span>
      </span>
      <span className={`flex min-w-0 flex-1 ${recipientBlock}`}>
        <Mark
          shape={shapes.get(payment.recipientId)}
          className={recipientFill}
        />
        <span className="flex min-w-0 flex-1 items-center px-2 py-1.5">
          <span className="min-w-0 wrap-anywhere">
            <span className="sr-only">to </span>
            {nameOf(recipient)}
          </span>
        </span>
      </span>
    </div>
  )
}

function Mark({
  shape,
  className,
}: {
  shape: Shape | undefined
  className: string
}) {
  return (
    <span
      className={`flex min-h-12 w-10 shrink-0 items-center justify-center text-on-icon md:w-12 ${className}`}
    >
      {shape && (
        <ShapeArt shape={shape} className="size-6 fill-current md:size-7.5" />
      )}
    </span>
  )
}

/** Whether it's paid, and what the person can do about it. */
function PaymentStatus({
  payment: { payerId, recipientId, amount, recorded },
  groupId,
  currency,
  people,
  knowsRecorded,
  isArchived,
}: OnePaymentProps) {
  if (!knowsRecorded) return null
  const payer = people.get(payerId)
  const recipient = people.get(recipientId)
  const row =
    'flex flex-wrap items-center gap-x-4.5 gap-y-2.5 pt-3 text-[1.0625rem] font-medium'

  if (!recorded) {
    if (!payer?.isYou || isArchived) return <p className={row}>Not paid yet.</p>
    return (
      <div className={row}>
        <SettleUp
          groupId={groupId}
          recipientId={recipientId}
          name={nameOf(recipient)}
        />
      </div>
    )
  }

  const page = `/groups/${groupId}/settlements/${recorded.id}`
  const part =
    recorded.amount === amount ? null : formatMoney(recorded.amount, currency)
  const waiting = `Waiting for ${nameOf(recipient)} to confirm.`
  if (payer?.isYou) {
    return (
      <div className={row}>
        <span className="wrap-anywhere">
          {part && `You recorded ${part}. `}
          {waiting}
        </span>
        <Button asChild variant="outline">
          <Link to={page}>
            See payment <span className="sr-only">to {nameOf(recipient)}</span>
          </Link>
        </Button>
      </div>
    )
  }
  const claim = part
    ? `${nameOf(payer)} says they’ve paid ${part}.`
    : `${nameOf(payer)} says it’s paid.`
  return (
    <div className={row}>
      <span className="wrap-anywhere">
        {recipient?.isYou ? claim : `${claim} ${waiting}`}
      </span>
      {recipient?.isYou && (
        <Button asChild variant="outline">
          <Link to={page}>
            Review payment <span className="sr-only">from {nameOf(payer)}</span>
          </Link>
        </Button>
      )}
    </div>
  )
}

type SettleUpProps = { groupId: string; recipientId: string; name: string }

export function SettleUp({ groupId, recipientId, name }: SettleUpProps) {
  return (
    <Button asChild variant="outline" size="lg">
      <Link to={`/groups/${groupId}/settle?to=${recipientId}`}>
        Settle up <span className="sr-only">with {name}</span>
      </Link>
    </Button>
  )
}

const nameOf = (person: Person | undefined) =>
  person?.left ? `${person.short} (left)` : (person?.short ?? '')
