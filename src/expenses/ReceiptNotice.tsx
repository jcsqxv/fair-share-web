import { Link } from 'react-router'

import { ApiError } from '@/api/errors'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useSendReceipt, useSentReceipt } from './useExpense'

type ReceiptNoticeProps = { groupId: string; expenseId: string }

/** Tells how the receipt is doing that was chosen while saving an expense. */
export function ReceiptNotice({ groupId, expenseId }: ReceiptNoticeProps) {
  const sent = useSentReceipt(expenseId)
  const send = useSendReceipt()
  if (!sent || sent.status === 'success') return null

  const { status, error, receipt } = sent
  if (status !== 'error' || !receipt) {
    return <Notice role="status">Adding the receipt…</Notice>
  }
  const refusal =
    error instanceof ApiError && error.status < 500 ? error : undefined
  // Then the same photo would be refused again.
  const isWrong = refusal !== undefined && refusal.status !== 429
  return (
    <Notice
      role="alert"
      tone="problem"
      action={
        isWrong ? (
          <Button asChild variant="strong">
            <Link to={`/groups/${groupId}/expenses/${expenseId}/edit`}>
              Choose another
            </Link>
          </Button>
        ) : (
          <Button variant="strong" onClick={() => send.mutate(receipt)}>
            Add the receipt again
          </Button>
        )
      }
    >
      <b className="block">The expense is saved, but the receipt isn’t</b>
      {refusal?.message ?? 'That photo didn’t upload.'} The expense already
      counts.
    </Notice>
  )
}
