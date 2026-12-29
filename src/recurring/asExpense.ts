import type { components } from '@/api/schema'
import { equalSplit } from '@/expenses/equalSplit'

type Schemas = components['schemas']
type Recurring = Schemas['RecurringExpenseDTO']

/**
 * What each expense it adds will be, so that it can be shown like one. In its
 * own currency, as the rate is only known on the day.
 */
export function asExpense(recurring: Recurring) {
  const { amount, currency, eachPaidOwnShare, splitType } = recurring
  // The API leaves the amounts out where they follow from the total.
  const shares = equalSplit(amount, recurring.splits.length)
  const part = (user: Schemas['UserSummaryDTO'], own: number) => ({
    userId: user.id,
    displayName: user.displayName,
    originalAmount: own,
    groupAmount: own,
    groupAmountOnHold: 0,
  })
  const splits = recurring.splits.map(({ user, amount: own }, index) => ({
    ...part(user, own ?? shares?.[index] ?? 0),
    targetAmount: own ?? shares?.[index] ?? 0,
    targetCurrency: currency,
  }))
  return {
    title: recurring.title,
    category: recurring.category,
    notes: recurring.notes,
    originalAmount: amount,
    originalCurrency: currency,
    groupAmount: amount,
    groupCurrency: currency,
    splitType,
    splits,
    payers: eachPaidOwnShare
      ? splits
      : recurring.payers.map(({ user, amount: own }) =>
          part(user, own ?? amount),
        ),
  }
}
