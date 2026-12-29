import type { Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import { nameDate } from '@/app/dates'
import { useIsNew } from '@/app/messages'
import { isLongAmount } from '@/money/isLongAmount'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import { formatAmount, formatMoney, shownAmount } from '@/money/money'
import { countComments } from '@/comments/describeComments'
import { EntryRow } from '@/components/EntryRow'
import { payersInOrder, whoPaid } from './whoPaid'

type Expense = components['schemas']['ExpenseSummaryDTO']

type ExpenseRowProps = {
  expense: Expense
  /** The signed-in person's id. */
  you: string | undefined
  shapes: ReadonlyMap<string, Shape>
  nameOf: (userId: string, fullName: string) => string
  /** For when no heading above says the date. */
  showDate: boolean
}

/** Amounts are in the group's currency, which stands under its name. */
export function ExpenseRow({
  expense,
  you,
  shapes,
  nameOf,
  showDate,
}: ExpenseRowProps) {
  const {
    groupAmount,
    groupAmountOnHold,
    groupCurrency,
    originalAmount,
    originalCurrency,
  } = expense
  const isNew = useIsNew(expense.id)
  useHidden()
  const payer = payersInOrder(expense.payers, you)[0]?.userId
  const amount = formatAmount(groupAmount, groupCurrency)
  // By the number, so that nothing moves once it's hidden.
  const isLong = isLongAmount(shownAmount(groupAmount, groupCurrency))
  const facts = expense.deleted
    ? ['Deleted, doesn’t count']
    : [
        whoPaid(expense.payers, you, nameOf),
        originalCurrency !== groupCurrency &&
          `was ${formatMoney(originalAmount, originalCurrency)}`,
        expense.recurringExpenseId && 'recurring',
        groupAmountOnHold > 0 &&
          (groupAmountOnHold === groupAmount
            ? 'on hold'
            : `${formatAmount(groupAmountOnHold, groupCurrency)} on hold`),
        countComments(expense.commentCount),
      ].filter(Boolean)
  return (
    <EntryRow
      isNew={isNew}
      to={`/groups/${expense.groupId}/expenses/${expense.id}`}
      avatar={{
        shape: payer === undefined ? undefined : shapes.get(payer),
        tone: expense.deleted
          ? 'quiet'
          : groupAmountOnHold > 0
            ? 'waiting'
            : payer === you
              ? 'you'
              : 'other',
      }}
      title={expense.deleted ? <s>{expense.title}</s> : expense.title}
      detail={
        <>
          {heard(facts.join(', '))}
          {showDate && `. ${nameDate(expense.expenseDate)}`}
        </>
      }
      amount={amount}
      isLong={isLong}
    >
      {!expense.deleted && <Share expense={expense} isLong={isLong} />}
    </EntryRow>
  )
}

type ShareProps = { expense: Expense; isLong: boolean }

/** How much of it is the person's, in words and as a part of the whole. */
function Share({ expense, isLong }: ShareProps) {
  const { groupAmount, groupCurrency, yourGroupShare } = expense
  const isHidden = useHidden()
  // A share can round to 0, so only this tells whether there is one.
  if (!expense.yourShareCurrency) {
    return (
      <span className="block text-muted-foreground">Not split with you</span>
    )
  }
  return (
    <span className="block text-muted-foreground">
      Your share {heard(formatAmount(yourGroupShare, groupCurrency))}
      {isHidden ? (
        // It would show how much. Its room stays.
        <span aria-hidden="true" className="mt-2 block h-2" />
      ) : (
        <span
          aria-hidden="true"
          data-tip={
            yourGroupShare < groupAmount
              ? `Your part is ${Math.round((100 * yourGroupShare) / groupAmount)}% of this`
              : 'All of this is yours'
          }
          className={`mt-2 ml-auto flex h-2 w-23 gap-0.5 md:w-[clamp(5rem,20*var(--page-part),12.5rem)] ${isLong ? 'max-md:ml-0' : ''}`}
        >
          <span
            className="bg-you-icon"
            style={{ width: `${(100 * yourGroupShare) / groupAmount}%` }}
          />
          {yourGroupShare < groupAmount && (
            <span className="flex-1 bg-other-icon" />
          )}
        </span>
      )}
    </span>
  )
}
