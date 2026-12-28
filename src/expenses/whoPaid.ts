import type { components } from '@/api/schema'

type Payer = components['schemas']['ExpensePayerDTO']

/** The payers of an expense, with the person themselves first. */
export const payersInOrder = (payers: readonly Payer[], you?: string) =>
  payers.toSorted((a, b) => Number(b.userId === you) - Number(a.userId === you))

/** Who paid, such as "You and Kofi paid" or "Kofi and 2 others paid". */
export function whoPaid(
  payers: readonly Payer[],
  you: string | undefined,
  nameOf: (userId: string, fullName: string) => string,
): string {
  const [first, second, ...others] = payersInOrder(payers, you).map(
    ({ userId, displayName }) =>
      userId === you ? 'You' : nameOf(userId, displayName),
  )
  if (!second) return `${first} paid`
  return others.length === 0
    ? `${first} and ${second} paid`
    : `${first} and ${others.length + 1} others paid`
}
