import { useRef } from 'react'
import { useNavigate, useParams } from 'react-router'

import type { components } from '@/api/schema'
import { useTell } from '@/app/messages'
import { usePageTitle } from '@/app/usePageTitle'
import { usePeople } from '@/balances/usePeople'
import { ErrorReference } from '@/components/ErrorReference'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { formatMoney } from '@/money/money'
import { describeAnswerError } from './describeAnswerError'
import { describePayment } from './describePayment'
import { NothingToPay } from './NothingToPay'
import { PayForm, type TypedPayment } from './PayForm'
import { proofTitle } from './payTitleText'
import { useSendProof } from './usePay'
import { useAnswer, usePayment } from './usePayment'

type Payment = components['schemas']['SettlementDTO']

/** Sends new proof of a payment that didn't arrive. */
export function ProofPage() {
  const { id = '', settlementId = '' } = useParams()
  const payment = usePayment(id, settlementId)
  const { group } = useGroup(id)
  const { you } = usePeople(id)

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
  return <Proof key={settlementId} payment={payment.data} />
}

function Proof({ payment }: { payment: Payment }) {
  const { groupId, id, status, amount, currency, payer, recipient } = payment
  const navigate = useNavigate()
  const tell = useTell()
  const { canChange } = useGroup(groupId)
  const { you, shapes, nameOf } = usePeople(groupId)
  const name = nameOf(recipient.id, recipient.displayName)
  const title = proofTitle(name)
  usePageTitle(title)

  const toPayment = `/groups/${groupId}/settlements/${id}`
  // One for as long as the form is open, so that a repeat is recognised.
  const key = useRef('')
  const saved = useRef(false)
  const send = useSendProof(payment, () => {
    saved.current = true
    tell(`Sent to ${name}`)
    void navigate(toPayment, { replace: true })
  })
  const next = useRef<{ typed: TypedPayment; maximum: number }>(undefined)
  const cancel = useAnswer(payment, () => {
    saved.current = true
    tell('Payment cancelled')
    const { typed, maximum = 0 } = next.current ?? {}
    void navigate(
      maximum > 0 ? `/groups/${groupId}/settle?to=${recipient.id}` : toPayment,
      { replace: true, state: maximum > 0 ? { typed } : null },
    )
  })

  if (!payment.canSendProof && !send.isSuccess && !cancel.isSuccess) {
    return (
      <NothingToPay
        title={title}
        link={{ to: toPayment, label: 'See the payment' }}
        isAnswer={send.isError || cancel.isError}
      >
        {!canChange
          ? 'This group is archived, so nothing in it can be changed.'
          : payer.id !== you
            ? `Only ${nameOf(payer.id, payer.displayName)} can send new proof of this payment.`
            : `${describePayment(payment, {
                payer: 'you',
                recipient: name,
                youPaid: true,
                youReceive: false,
              })}. ${
                status === 'DISPUTED'
                  ? 'It’s closed, so it takes no new proof.'
                  : 'It needs no new proof.'
              }`}
      </NothingToPay>
    )
  }

  const failure = describeAnswerError(cancel.error, payment.canCancel)
  return (
    <>
      <h1 className="sr-only">{title}</h1>
      <PayForm
        to={{ userId: recipient.id, name, planned: 0, most: amount }}
        currency={currency}
        shape={shapes.get(recipient.id)}
        again={payment}
        isSaving={
          send.isPending ||
          send.isSuccess ||
          cancel.isPending ||
          cancel.isSuccess
        }
        error={send.error}
        recorded={toPayment}
        saved={saved}
        onSave={({ settledAt, note, proofReference }, photo) => {
          key.current ||= crypto.randomUUID()
          send.mutate({
            body: { settledAt, note, proofReference },
            photo,
            idempotencyKey: key.current,
          })
        }}
        renderTooMuch={(maximum, typed) => (
          <Notice
            role="alert"
            tabIndex={-1}
            tone="problem"
            className="outline-none md:px-5"
            action={
              <ConfirmDialog
                trigger={
                  <Button
                    type="button"
                    variant="outline"
                    disabled={cancel.isPending}
                  >
                    {cancel.isPending
                      ? 'Cancelling…'
                      : maximum > 0
                        ? 'Cancel it and record a new one'
                        : 'Cancel this payment'}
                  </Button>
                }
                title="Cancel this payment?"
                description={`${name} will be told. This can’t be undone.${maximum > 0 ? ' You then record the new one.' : ''}`}
                confirmLabel="Cancel the payment"
                dismissLabel="Keep it"
                destructive
                onConfirm={() => {
                  next.current = { typed, maximum }
                  cancel.mutate({ kind: 'cancel' })
                }}
              />
            }
          >
            {maximum > 0
              ? `This payment is ${formatMoney(amount, currency)}, but by now you can pay ${name} at most ${formatMoney(maximum, currency)}. Cancel this payment and record a new one.`
              : `This payment is ${formatMoney(amount, currency)}, but by now you have nothing to pay ${name}. You can cancel it.`}
            {failure.general && (
              <span className="mt-2 block font-medium">
                {failure.general}
                <ErrorReference error={cancel.error} />
              </span>
            )}
          </Notice>
        )}
      />
    </>
  )
}
