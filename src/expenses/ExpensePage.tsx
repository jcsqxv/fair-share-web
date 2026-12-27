import { useParams } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { formatDate } from '@/app/dates'
import { usePageTitle } from '@/app/usePageTitle'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { formatMoney } from '@/money/money'
import { ReceiptNotice } from './ReceiptNotice'
import { useExpense } from './useExpense'
import { whoPaid } from './whoPaid'

export function ExpensePage() {
  const { id = '', expenseId = '' } = useParams()
  const expense = useExpense(id, expenseId)
  const you = useAccount().data?.id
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
      <ReceiptNotice expenseId={expenseId} />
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
      </div>
    </>
  )
}
