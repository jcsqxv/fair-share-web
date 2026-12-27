import { Link } from 'react-router'

import type { Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import { nameDate } from '@/app/dates'
import { Avatar } from '@/components/ui/avatar'
import { formatAmount, formatMoney } from '@/money/money'
import { payersInOrder, whoPaid } from './whoPaid'

type Expense = components['schemas']['ExpenseSummaryDTO']

type ExpenseRowProps = {
  expense: Expense
  /** The signed-in person's id. */
  you: string | undefined
  shapes: ReadonlyMap<string, Shape>
  /** For when no heading above says the date. */
  showDate: boolean
}

/** Amounts are in the group's currency, which the list's heading names. */
export function ExpenseRow({
  expense,
  you,
  shapes,
  showDate,
}: ExpenseRowProps) {
  const { groupAmount, groupCurrency, originalAmount, originalCurrency } =
    expense
  const struck = expense.deleted ? 'line-through' : ''
  const payers = payersInOrder(expense.payers, you).slice(0, 2)
  return (
    <li className="flex flex-wrap items-center gap-x-8 gap-y-2.5 border-b py-4 md:gap-y-3 md:py-4.5">
      <div className="flex min-w-0 flex-[1_1_18.75rem] items-center gap-3.5 max-md:basis-full md:flex-[1_1_21.25rem]">
        <span className="flex w-11 shrink-0 gap-0.5">
          {payers.map(({ userId }) => (
            <Avatar
              key={userId}
              shape={shapes.get(userId)}
              tone={userId === you ? 'you' : 'other'}
              className={payers.length > 1 ? 'size-[1.3125rem]' : 'size-11'}
            />
          ))}
        </span>
        <div className="min-w-0 flex-1">
          <Link
            to={`/groups/${expense.groupId}/expenses/${expense.id}`}
            className={`text-[1.1875rem] leading-tight font-medium tracking-tight wrap-anywhere hover:underline md:text-[1.375rem] ${struck}`}
          >
            {expense.title}
          </Link>
          <p className="leading-snug wrap-anywhere text-muted-foreground">
            {whoPaid(expense.payers, you)}.
            {originalCurrency !== groupCurrency &&
              ` Was ${formatMoney(originalAmount, originalCurrency)}.`}
            {expense.recurringExpenseId && ' Recurring.'}
            {showDate && ` ${nameDate(expense.expenseDate)}.`}
          </p>
        </div>
        <span
          className={`text-xl font-medium tracking-tight md:text-2xl ${struck}`}
        >
          {formatAmount(groupAmount, groupCurrency)}
        </span>
      </div>
      <div className="flex min-w-0 flex-[2_1_18.75rem] gap-0.75 max-md:basis-full md:flex-[2_1_30rem]">
        <Shares expense={expense} />
      </div>
    </li>
  )
}

const part =
  'flex min-w-0 justify-between gap-x-2 px-2.5 py-2 text-[0.9375rem] max-md:flex-col md:px-3.5'

function Shares({ expense }: { expense: Expense }) {
  const { groupAmount, groupCurrency, yourGroupShare } = expense
  if (expense.deleted) {
    return (
      <span className={`${part} flex-1 bg-settled`}>
        Deleted, doesn’t count
      </span>
    )
  }
  // A share can round to 0, so only this tells whether there is one.
  if (!expense.yourShareCurrency) {
    return <span className={`${part} flex-1 bg-muted`}>Not split with you</span>
  }
  const rest = groupAmount - yourGroupShare
  // As wide as the share, but never too narrow to read.
  const grow = (amount: number) => ({
    flex: `${Math.max(amount / groupAmount, 0.3)} 1 0`,
  })
  return (
    <>
      <span className={`${part} block-you`} style={grow(yourGroupShare)}>
        You{' '}
        <b className="font-medium">
          {formatAmount(yourGroupShare, groupCurrency)}
        </b>
      </span>
      {rest > 0 && (
        <span className={`${part} block-other`} style={grow(rest)}>
          Others{' '}
          <b className="font-medium">{formatAmount(rest, groupCurrency)}</b>
        </span>
      )}
    </>
  )
}
