import type { components } from '@/api/schema'
import type { Filters } from '@/expenses/filters'
import { asExpense } from './asExpense'

type Recurring = components['schemas']['RecurringExpenseDTO']

/** Those the filters leave. None by date or in another order: they have neither. */
export function matching(
  all: readonly Recurring[],
  { payer, category, from, to, sort }: Filters,
): Recurring[] {
  if (from || to || sort !== 'newest') return []
  return all.filter(
    (one) =>
      (!payer ||
        asExpense(one).payers.some(({ userId }) => userId === payer)) &&
      (!category || one.category?.toLowerCase() === category.toLowerCase()),
  )
}
