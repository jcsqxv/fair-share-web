import type { components } from '@/api/schema'
import { formatAmount } from '@/money/money'
import type { Person } from './draft'

type Expense = components['schemas']['ExpenseDetailDTO']

export type Change = {
  person: Person
  paid: number
  share: number
  /** Above 0 when they get it back, below 0 when they owe it. */
  net: number
}

/** What an expense changes for everyone in it: the person first, then payers. */
export function changesOf(
  { payers, splits }: Pick<Expense, 'payers' | 'splits'>,
  people: readonly Person[],
): Change[] {
  const amountIn = (
    parts: readonly { userId: string; groupAmount: number }[],
    id: string,
  ) => parts.find(({ userId }) => userId === id)?.groupAmount ?? 0
  return people
    .map((person) => {
      const paid = amountIn(payers, person.userId)
      const share = amountIn(splits, person.userId)
      return { person, paid, share, net: paid - share }
    })
    .filter(({ paid, share }) => paid > 0 || share > 0)
    .toSorted(
      (a, b) =>
        Number(b.person.isYou) - Number(a.person.isYou) || b.paid - a.paid,
    )
}

/** One of them in words: what it comes to, and why. */
export function describeChange(
  { person: { short, isYou, left }, paid, share, net }: Change,
  currency: string,
): { label: string; reason: string } {
  const name = left ? `${short} (left)` : short
  const own = isYou ? 'your' : 'their'
  const money = (amount: number) => formatAmount(amount, currency)
  const verb =
    net > 0
      ? isYou
        ? 'get back'
        : 'gets back'
      : net < 0
        ? isYou
          ? 'owe'
          : 'owes'
        : isYou
          ? 'are even'
          : 'is even'
  const reason =
    paid === 0
      ? 'paid nothing towards this'
      : share === 0
        ? `paid ${money(paid)}, all for others`
        : net > 0
          ? `paid ${money(paid)}, and ${money(share)} was ${own} own part`
          : net < 0
            ? `paid ${money(paid)} of ${own} ${money(share)} part`
            : `paid exactly ${own} own part`
  return { label: `${name} ${verb}`, reason: `${short} ${reason}` }
}
