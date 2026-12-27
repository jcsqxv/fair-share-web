import type { components } from '@/api/schema'
import type { Filters } from '@/expenses/filters'
import { hasWords } from '@/lists/words'
import { asExpense } from './asExpense'

type Recurring = components['schemas']['RecurringExpenseDTO']

/** Those the filters leave. None by date or in another order: they have neither. */
export function matching(
  all: readonly Recurring[],
  { query = '', payer, category, when, sort }: Filters,
): Recurring[] {
  if (when || sort !== 'newest') return []
  return all.filter(
    (one) =>
      (!query ||
        // Where the API looks for it in an expense.
        hasWords(
          query,
          one.title,
          one.category ?? null,
          one.notes ?? null,
          ...asExpense(one).payers.map(({ displayName }) => displayName),
        )) &&
      (!payer ||
        asExpense(one).payers.some(({ userId }) => userId === payer)) &&
      (!category || one.category?.toLowerCase() === category.toLowerCase()),
  )
}
