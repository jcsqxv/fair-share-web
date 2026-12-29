import { useRef, useState } from 'react'

import type { components } from '@/api/schema'
import { nameDate, nameDay } from '@/app/dates'
import { useBalances } from '@/balances/useBalances'
import { usePeople } from '@/balances/usePeople'
import { Comments } from '@/comments/Comments'
import type { CommentList } from '@/comments/useComments'
import { AskBeforeLeaving } from '@/components/AskBeforeLeaving'
import { Fact, Facts } from '@/components/Section'
import { ShapeArt } from '@/components/ShapeArt'
import { useGroup } from '@/groups/useGroup'
import { BlockAmount } from '@/money/BlockAmount'
import { useHidden } from '@/money/hidden'
import { formatAmount } from '@/money/money'
import { describePayment } from './describePayment'
import { PaymentActions } from './PaymentActions'
import { PaymentHistory } from './PaymentHistory'
import { PaymentProof } from './PaymentProof'

type Payment = components['schemas']['SettlementDTO']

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

type PaymentViewProps = {
  payment: Payment
  /** Loads the payment again, with a new link to its photo. */
  onReload: () => Promise<Payment | undefined>
  /** Without them it's beside a list, where the proof goes below the rest. */
  comments?: CommentList
}

/** One payment: its proof, how it stands, and what can be done about it. */
export function PaymentView({ payment, onReload, comments }: PaymentViewProps) {
  const isInPane = !comments
  const id = payment.groupId
  const { canChange } = useGroup(id)
  const { you, shapes, nameOf } = usePeople(id)
  const balances = useBalances(id).data
  useHidden()
  const heading = useRef<HTMLHeadingElement>(null)
  const Heading = isInPane ? 'h2' : 'h1'

  const { status, amount, currency, settledAt, note, disputeReason } = payment
  const { payer, recipient, resolvedAt } = payment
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
    <div
      className={`grid gap-1 ${isInPane ? '[&>section]:order-1' : 'md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]'}`}
    >
      <PaymentProof
        payment={payment}
        name={`Proof of ${youPaid ? 'your payment' : `${names.payer}’s payment`}`}
        onReload={onReload}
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
          <Heading
            ref={heading}
            tabIndex={-1}
            className="relative text-[clamp(min(1.625rem,9vw),3.6*var(--page-part),2.25rem)] leading-[1.1] wrap-anywhere outline-none"
          >
            {describePayment(payment, { ...names, youPaid, youReceive })}
          </Heading>
          <p className="relative">
            <BlockAmount
              minorUnits={amount}
              currency={currency}
              isExact
              size="payment"
            />
          </p>
        </div>
        <div
          className={isInPane ? 'pt-3.5 pb-7.5' : 'px-5 pt-3.5 pb-10 md:px-10'}
        >
          {status === 'DISPUTED' && disputeReason && (
            <p className="py-4 text-lg wrap-anywhere whitespace-pre-line">
              “{disputeReason}”
            </p>
          )}
          {status === 'DISPUTED' && !payment.open && (
            <p className="py-4">
              This is closed: {youPaid ? 'you have' : `${names.payer} has`}{' '}
              recorded another payment or settled up since.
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
            key={payment.id}
            payment={payment}
            {...names}
            youPaid={youPaid}
            youReceive={youReceive}
            canChange={canChange}
            // The button that was pressed is gone. A dialog that just closed
            // still gives it the focus back, so this waits for that.
            onAnswered={() => setTimeout(() => heading.current?.focus())}
          />
          <PaymentHistory
            payment={payment}
            name={`${youPaid ? 'your payment' : `${names.payer}’s payment`}`}
            onReload={onReload}
            level={isInPane ? 3 : 2}
          />
          {comments && (
            <PaymentComments
              key={`comments-${payment.id}`}
              payment={payment}
              list={comments}
            />
          )}
        </div>
      </div>
    </div>
  )
}

type PaymentCommentsProps = { payment: Payment; list: CommentList }

function PaymentComments({ payment, list }: PaymentCommentsProps) {
  const { groupId, id, commentCount, canComment } = payment
  const [text, setText] = useState('')
  return (
    <div className="mt-9">
      <AskBeforeLeaving isChanged={text.trim() !== ''} />
      <Comments
        subject={{ kind: 'payment', groupId, id }}
        list={list}
        count={commentCount}
        canComment={canComment}
        text={text}
        onTextChange={setText}
      />
    </div>
  )
}
