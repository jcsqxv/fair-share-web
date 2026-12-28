import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { Link } from 'react-router'

import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'
import type { components } from '@/api/schema'
import { useTell } from '@/app/messages'
import { ErrorReference } from '@/components/ErrorReference'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { Textarea } from '@/components/ui/textarea'
import { formatMoney } from '@/money/money'
import { useAnswer } from './usePayment'

type Payment = components['schemas']['SettlementDTO']

const LONGEST_REASON = 500

type PaymentActionsProps = {
  payment: Payment
  /** Their names, for the one that isn't the person. */
  payer: string
  recipient: string
  youPaid: boolean
  youReceive: boolean
  canChange: boolean
  /** It didn't arrive, and there's still something to pay. */
  canSendAgain: boolean
  onAnswered: () => void
}

/** What the person can still do about a payment. */
export function PaymentActions({
  payment,
  payer,
  recipient,
  youPaid,
  youReceive,
  canChange,
  canSendAgain,
  onAnswered,
}: PaymentActionsProps) {
  const [isRefusing, setRefusing] = useState(false)
  const tell = useTell()
  const answer = useAnswer(payment, ({ kind }) => {
    tell(
      kind === 'confirm'
        ? `${payer}’s payment is settled`
        : kind === 'dispute'
          ? `We’ll tell ${payer}`
          : 'Payment cancelled',
    )
    onAnswered()
  })
  const isBusy = answer.isPending
  const isWaiting = payment.status === 'PENDING'
  const amount = formatMoney(payment.amount, payment.currency)
  const { general, reason } = describeAnswerError(answer.error, isWaiting)

  return (
    <div className="mt-6 flex flex-col gap-5">
      {general && (
        <Notice role="alert" tone="problem" className="md:px-5">
          {general}
          <ErrorReference error={answer.error} />
        </Notice>
      )}
      {isWaiting && !canChange && (youPaid || youReceive) && (
        <p>This group is archived, so nothing in it can be changed.</p>
      )}
      {isWaiting && canChange && youReceive && isRefusing && (
        <RefuseForm
          name={payer}
          error={reason}
          isSaving={isBusy}
          onSend={(text) => answer.mutate({ kind: 'dispute', reason: text })}
          onBack={() => setRefusing(false)}
        />
      )}
      <div className="flex flex-wrap gap-2.5 empty:hidden max-md:*:flex-auto">
        {isWaiting && canChange && youReceive && !isRefusing && (
          <>
            <ConfirmDialog
              trigger={
                <Button size="lg" disabled={isBusy}>
                  {isBusy ? 'Saving…' : 'It arrived'}
                </Button>
              }
              title={`Did ${amount} arrive from ${payer}?`}
              description="It then counts in both your balances. This can’t be undone."
              confirmLabel="Yes, it arrived"
              onConfirm={() => answer.mutate({ kind: 'confirm' })}
            />
            <Button
              size="lg"
              variant="outline"
              disabled={isBusy}
              onClick={() => setRefusing(true)}
            >
              It didn’t arrive
            </Button>
          </>
        )}
        {isWaiting && canChange && youPaid && (
          <ConfirmDialog
            trigger={
              <Button size="lg" variant="outline" disabled={isBusy}>
                {isBusy ? 'Cancelling…' : 'Cancel this payment'}
              </Button>
            }
            title="Cancel this payment?"
            description={`${recipient} will be told, and won’t have to check it. This can’t be undone, but you can record it again.`}
            confirmLabel="Cancel the payment"
            dismissLabel="Keep it"
            destructive
            onConfirm={() => answer.mutate({ kind: 'cancel' })}
          />
        )}
        {canSendAgain && (
          <Button asChild size="lg">
            <Link
              to={`/groups/${payment.groupId}/settle?to=${payment.recipient.id}`}
            >
              Send new proof
            </Link>
          </Button>
        )}
      </div>
    </div>
  )
}

type RefuseFormProps = {
  name: string
  error: string | undefined
  isSaving: boolean
  onSend: (reason: string) => void
  onBack: () => void
}

function RefuseForm({
  name,
  error,
  isSaving,
  onSend,
  onBack,
}: RefuseFormProps) {
  const [reason, setReason] = useState('')
  const [found, setFound] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  // On opening, and again for a mistake.
  useEffect(() => field.current?.focus(), [found, error])

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (isSaving) return
    const text = reason.trim()
    // The API takes no answer without a reason.
    const problem = !text
      ? `Write what’s wrong, so that ${name} can fix it`
      : text.length > LONGEST_REASON
        ? `Use at most ${LONGEST_REASON} characters`
        : ''
    setFound(problem)
    if (!problem) onSend(text)
    else field.current?.focus()
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <Field
        label={`Tell ${name} what’s wrong`}
        help="Everyone in the group can read it."
        error={found || error}
      >
        {(control) => (
          <Textarea
            {...control}
            ref={field}
            rows={2}
            value={reason}
            onChange={(event) => {
              setFound('')
              setReason(event.target.value)
            }}
          />
        )}
      </Field>
      <div className="flex flex-wrap gap-2.5 max-md:*:flex-auto">
        <Button type="submit" size="lg" disabled={isSaving}>
          {isSaving ? 'Sending…' : `Tell ${name}`}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          disabled={isSaving}
          onClick={onBack}
        >
          Go back
        </Button>
      </div>
    </form>
  )
}

function describeAnswerError(
  error: Error | null,
  isWaiting: boolean,
): { general?: string; reason?: string } {
  if (!error) return {}
  if (!(error instanceof ApiError) || error.status >= 500) {
    // Once it no longer waits, the page shows that it was saved after all.
    return isWaiting
      ? { general: 'We can’t tell whether that was saved. Try again.' }
      : {}
  }
  switch (error.code) {
    case 'INVALID_STATE_TRANSITION':
      return {
        general:
          'This was already answered or cancelled. Here is how it stands now.',
      }
    case 'ARCHIVED_GROUP':
      return {
        general: 'This group has been archived, so nothing in it can change.',
      }
  }
  const { fields, general } = formErrors(error, ['reason'])
  return {
    ...(fields.reason && { reason: fields.reason }),
    ...(general.length > 0 && { general: general.join(' ') }),
  }
}
