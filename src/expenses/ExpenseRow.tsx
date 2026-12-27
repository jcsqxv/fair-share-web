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

/** Amounts are in the group's currency, which stands under its name. */
export function ExpenseRow({
  expense,
  you,
  shapes,
  showDate,
}: ExpenseRowProps) {
  const { groupAmount, groupCurrency, originalAmount, originalCurrency } =
    expense
  const payer = payersInOrder(expense.payers, you)[0]?.userId
  const amount = formatAmount(groupAmount, groupCurrency)
  // Beside one this long, a phone has no room left for the name.
  const isLong = amount.length > 10
  const facts = expense.deleted
    ? ['Deleted, doesn’t count']
    : [
        whoPaid(expense.payers, you),
        originalCurrency !== groupCurrency &&
          `was ${formatMoney(originalAmount, originalCurrency)}`,
        expense.recurringExpenseId && 'recurring',
      ].filter(Boolean)
  return (
    <li className="border-t">
      <Link
        to={`/groups/${expense.groupId}/expenses/${expense.id}`}
        className={`flex min-h-19 pressable items-center gap-x-4 gap-y-1.5 py-2.5 ${isLong ? 'max-md:flex-wrap' : ''}`}
      >
        <Avatar
          shape={payer === undefined ? undefined : shapes.get(payer)}
          tone={expense.deleted ? 'quiet' : payer === you ? 'you' : 'other'}
          className="size-11"
        />
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span
            className={`block text-lg leading-[1.3] font-medium ${expense.deleted ? 'line-through' : ''}`}
          >
            {expense.title}
          </span>{' '}
          <span className="block text-muted-foreground">
            {facts.join(', ')}
            {showDate && `. ${nameDate(expense.expenseDate)}`}
          </span>
        </span>{' '}
        <span
          className={`shrink-0 text-right ${isLong ? 'max-md:basis-full max-md:pl-15 max-md:text-left' : ''}`}
        >
          <span className="block text-xl leading-[1.3] font-medium whitespace-nowrap">
            {amount}
          </span>{' '}
          {!expense.deleted && <Share expense={expense} isLong={isLong} />}
        </span>
      </Link>
    </li>
  )
}

type ShareProps = { expense: Expense; isLong: boolean }

/** How much of it is the person's, in words and as a part of the whole. */
function Share({ expense, isLong }: ShareProps) {
  const { groupAmount, groupCurrency, yourGroupShare } = expense
  // A share can round to 0, so only this tells whether there is one.
  if (!expense.yourShareCurrency) {
    return (
      <span className="block text-muted-foreground">Not split with you</span>
    )
  }
  return (
    <span className="block text-muted-foreground">
      Your share {formatAmount(yourGroupShare, groupCurrency)}
      <span
        aria-hidden="true"
        className={`mt-2 ml-auto flex h-2 w-23 gap-0.5 md:w-[clamp(5rem,20vw,12.5rem)] ${isLong ? 'max-md:ml-0' : ''}`}
      >
        <span
          className="bg-you-icon"
          style={{ width: `${(100 * yourGroupShare) / groupAmount}%` }}
        />
        {yourGroupShare < groupAmount && (
          <span className="flex-1 bg-other-icon" />
        )}
      </span>
    </span>
  )
}
