import { Link, useNavigate, useParams } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { ApiError } from '@/api/errors'
import { formatDate } from '@/app/dates'
import { usePageTitle } from '@/app/usePageTitle'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { Tag } from '@/components/ui/status-tag'
import { formatMoney } from '@/money/money'
import { ReceiptNotice } from './ReceiptNotice'
import { useCanChange, useDeleteExpense, useExpense } from './useExpense'
import { whoPaid } from './whoPaid'

export function ExpensePage() {
  const { id = '', expenseId = '' } = useParams()
  const expense = useExpense(id, expenseId)
  const you = useAccount().data?.id
  const canChange = useCanChange(id, expense.data)
  usePageTitle(expense.data?.title ?? 'Expense')

  if (expense.isLoadingError) {
    return (
      <ErrorState
        error={expense.error}
        what="this expense"
        onRetry={() => void expense.refetch()}
      />
    )
  }
  if (!expense.data) return <Loading label="Loading the expense…" />

  const { title, category, expenseDate, payers } = expense.data
  const { originalAmount, originalCurrency, groupAmount, groupCurrency } =
    expense.data
  return (
    <>
      <ReceiptNotice groupId={id} expenseId={expenseId} />
      <PageTitle
        detail={[category, formatDate(expenseDate)].filter(Boolean).join(', ')}
      >
        {title}
      </PageTitle>
      <div className="px-5 pb-10 md:px-10">
        <p className="text-2xl font-extrabold tracking-tight md:text-4xl">
          {formatMoney(groupAmount, groupCurrency)}
        </p>
        <p className="mt-1.5 text-[1.0625rem] text-muted-foreground">
          {whoPaid(payers, you)}.
          {originalCurrency !== groupCurrency &&
            ` Was ${formatMoney(originalAmount, originalCurrency)}.`}
        </p>
        {expense.data.deleted && (
          <Tag className="mt-5 inset-ring-2 inset-ring-foreground">
            Deleted, doesn’t count
          </Tag>
        )}
        {canChange && (
          <ChangeExpense groupId={id} expenseId={expenseId} title={title} />
        )}
      </div>
    </>
  )
}

type ChangeExpenseProps = { groupId: string; expenseId: string; title: string }

function ChangeExpense({ groupId, expenseId, title }: ChangeExpenseProps) {
  const navigate = useNavigate()
  const remove = useDeleteExpense(groupId, expenseId, () => {
    void navigate(`/groups/${groupId}`, { replace: true })
  })
  const refusal =
    remove.error instanceof ApiError && remove.error.status < 500
      ? remove.error
      : undefined
  return (
    <div className="mt-7">
      {remove.isError && (
        <Notice role="alert" tone="problem" className="mb-4 md:px-5">
          {refusal?.message ??
            'We can’t tell whether it was deleted. Delete it again to be sure.'}
        </Notice>
      )}
      <div className="flex flex-wrap gap-2.5">
        <Button asChild variant="outline">
          <Link to={`/groups/${groupId}/expenses/${expenseId}/edit`}>Edit</Link>
        </Button>
        <ConfirmDialog
          trigger={
            <Button variant="destructive" disabled={remove.isPending}>
              {remove.isPending ? 'Deleting…' : 'Delete'}
            </Button>
          }
          title={`Delete ${title}?`}
          description="It stops counting in everyone’s balance, and it can’t be brought back."
          confirmLabel="Delete expense"
          destructive
          onConfirm={() => remove.mutate()}
        />
      </div>
    </div>
  )
}
