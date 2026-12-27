import { ApiError } from '@/api/errors'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useSendReceipt, useSentReceipt } from './useExpense'

/** Tells how the receipt is doing that was chosen while saving an expense. */
export function ReceiptNotice({ expenseId }: { expenseId: string }) {
  const sent = useSentReceipt(expenseId)
  const send = useSendReceipt()
  if (!sent || sent.status === 'success') return null

  const { status, error, receipt } = sent
  if (status !== 'error' || !receipt) {
    return <Notice role="status">Adding the receipt…</Notice>
  }
  const reason =
    error instanceof ApiError && error.status < 500
      ? error.message
      : 'That photo didn’t upload.'
  return (
    <Notice
      role="alert"
      tone="problem"
      action={
        <Button variant="strong" onClick={() => send.mutate(receipt)}>
          Add the receipt again
        </Button>
      }
    >
      <b className="block">The expense is saved, but the receipt isn’t</b>
      {reason} The expense already counts.
    </Notice>
  )
}
