import { useRef } from 'react'
import { useParams } from 'react-router'

import { nameDate, nameDay } from '@/app/dates'
import { usePageTitle } from '@/app/usePageTitle'
import { needsAnswer } from '@/balances/standing'
import { useBalances, useOwnPayments } from '@/balances/useBalances'
import { usePeople } from '@/balances/usePeople'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { Fact, Facts } from '@/components/Section'
import { ShapeArt } from '@/components/ShapeArt'
import { useGroup } from '@/groups/useGroup'
import { BlockAmount } from '@/money/BlockAmount'
import { formatAmount } from '@/money/money'
import { describePayment } from './describePayment'
import { PaymentActions } from './PaymentActions'
import { PaymentProof } from './PaymentProof'
import { usePayment, usePaymentName } from './usePayment'

const looks = {
  waiting: ['block-waiting', 'fill-waiting-shape'],
  problem: ['block-problem', 'fill-problem-shape'],
  you: ['block-you', 'fill-you-shape'],
  other: ['block-other', 'fill-other-shape'],
  cancelled: ['bg-settled', 'fill-settled-shape'],
} as const

const answered = {
  CONFIRMED: 'Confirmed',
  DISPUTED: 'Answered',
  CANCELLED: 'Cancelled',
}

/** One payment: its proof, how it stands, and what can be done about it. */
export function PaymentPage() {
  const { id = '', settlementId = '' } = useParams()
  const payment = usePayment(id, settlementId)
  const name = usePaymentName(id, settlementId) ?? 'Payment'
  const { group, canChange } = useGroup(id)
  const { you, shapes, nameOf } = usePeople(id)
  const balances = useBalances(id).data
  const own = useOwnPayments(id).data
  const heading = useRef<HTMLHeadingElement>(null)
  usePageTitle(name)

  if (payment.isLoadingError) {
    return (
      <ErrorState
        error={payment.error}
        what="this payment"
        onRetry={() => void payment.refetch()}
      />
    )
  }
  if (!payment.data || !group.data || !you) {
    return <Loading label="Loading the payment…" />
  }

  const { status, amount, currency, settledAt, note, disputeReason } =
    payment.data
  const { payer, recipient, resolvedAt } = payment.data
  const names = {
    payer: nameOf(payer.id, payer.displayName),
    recipient: nameOf(recipient.id, recipient.displayName),
  }
  const youPaid = payer.id === you
  const youReceive = recipient.id === you
  const [block, art] =
    looks[
      status === 'PENDING'
        ? 'waiting'
        : status === 'DISPUTED'
          ? 'problem'
          : status === 'CANCELLED'
            ? 'cancelled'
            : youPaid
              ? 'you'
              : 'other'
    ]
  const planned = balances?.simplified.find(
    (one) =>
      one.payerUserId === payer.id && one.recipientUserId === recipient.id,
  )?.amount
  const shape = shapes.get(payer.id)
  return (
    <div className="grid gap-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <PaymentProof
        payment={payment.data}
        name={`Proof of ${youPaid ? 'your payment' : `${names.payer}’s payment`}`}
        onReload={async () => (await payment.refetch()).data}
      />
      <div className="min-w-0">
        <div
          className={`relative flex min-h-75 flex-col gap-6.5 overflow-hidden px-5 py-6.5 md:min-h-100 md:px-10 ${block}`}
        >
          {shape && (
            <ShapeArt
              shape={shape}
              className={`absolute right-0 bottom-0 h-[72%] max-w-full ${art}`}
            />
          )}
          <h1
            ref={heading}
            tabIndex={-1}
            className="relative text-[clamp(1.625rem,3.6vw,2.25rem)] leading-[1.1] wrap-anywhere outline-none"
          >
            {describePayment(status, { ...names, youPaid, youReceive })}
          </h1>
          <p className="relative">
            <BlockAmount
              minorUnits={amount}
              currency={currency}
              isExact
              size="payment"
            />
          </p>
        </div>
        <div className="px-5 pt-3.5 pb-10 md:px-10">
          {status === 'DISPUTED' && disputeReason && (
            <p className="py-4 text-lg wrap-anywhere whitespace-pre-line">
              “{disputeReason}”
            </p>
          )}
          <div className="border-b [&>dl>:first-child]:border-t-0">
            <Facts>
              {!youPaid && !youReceive && (
                <Fact term="From">{names.payer}</Fact>
              )}
              {!youReceive && (!youPaid || status === 'CANCELLED') && (
                <Fact term="To">{names.recipient}</Fact>
              )}
              <Fact term="Paid on">{nameDate(settledAt)}</Fact>
              {status !== 'PENDING' && resolvedAt && (
                <Fact term={answered[status]}>{nameDay(resolvedAt)}</Fact>
              )}
              {note && (
                <Fact term="Note">
                  <span className="whitespace-pre-line">{note}</span>
                </Fact>
              )}
              {status === 'PENDING' && planned !== undefined && (
                <Fact
                  term={`After this, ${youPaid ? 'you owe' : `${names.payer} owes`} ${names.recipient}`}
                >
                  {formatAmount(Math.max(0, planned - amount), currency)}
                </Fact>
              )}
            </Facts>
          </div>
          <PaymentActions
            // Another payment starts without what was typed for this one.
            key={settlementId}
            payment={payment.data}
            {...names}
            youPaid={youPaid}
            youReceive={youReceive}
            canChange={canChange}
            canSendAgain={
              canChange &&
              youPaid &&
              status === 'DISPUTED' &&
              needsAnswer(own ?? [], balances?.raw ?? [], you).some(
                (one) => one.id === settlementId,
              )
            }
            // The button that was pressed is gone. A dialog that just closed
            // still gives it the focus back, so this waits for that.
            onAnswered={() => setTimeout(() => heading.current?.focus())}
          />
        </div>
      </div>
    </div>
  )
}
