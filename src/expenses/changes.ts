import type { components } from '@/api/schema'
import { formatAmount } from '@/money/money'
import { verbs, type Tense } from './describePaid'
import type { Person } from './draft'

type Part = Pick<
  components['schemas']['ExpensePayerDTO'],
  'userId' | 'groupAmount'
>

export type Change = {
  person: Person
  paid: number
  share: number
  /** Above 0 when they get it back, below 0 when they owe it. */
  net: number
}

/** What an expense changes for everyone in it: the person first, then payers. */
export function changesOf(
  { payers, splits }: { payers: readonly Part[]; splits: readonly Part[] },
  people: readonly Person[],
): Change[] {
  const amountIn = (parts: readonly Part[], id: string) =>
    parts.find(({ userId }) => userId === id)?.groupAmount ?? 0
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
  tense: Tense = 'paid',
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
  const pay = verbs[tense][isYou ? 'you' : 'other']
  const reason =
    paid === 0
      ? `${pay} nothing towards this`
      : share === 0
        ? `${pay} ${money(paid)}, all for others`
        : net > 0
          ? `${pay} ${money(paid)}, and ${money(share)} ${verbs[tense].is} ${own} own part`
          : net < 0
            ? `${pay} ${money(paid)} of ${own} ${money(share)} part`
            : `${pay} exactly ${own} own part`
  return { label: `${name} ${verb}`, reason: `${short} ${reason}` }
}
