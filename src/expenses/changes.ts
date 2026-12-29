import type { components } from '@/api/schema'
import { formatAmount } from '@/money/money'
import { verbs, type Tense } from './describePaid'
import type { Person } from './draft'

type Part = Pick<
  components['schemas']['ExpensePayerDTO'],
  'userId' | 'groupAmount' | 'groupAmountOnHold'
>

export type Change = {
  person: Person
  paid: number
  share: number
  /** Above 0 when they get it back, below 0 when they owe it. */
  net: number
  /** The same for what is on hold, which isn't in `net`. */
  netOnHold: number
  /** Whether nothing of theirs counts until it's sorted out. */
  isOnHold: boolean
}

/** What an expense changes for everyone in it: the person first, then payers. */
export function changesOf(
  { payers, splits }: { payers: readonly Part[]; splits: readonly Part[] },
  people: readonly Person[],
): Change[] {
  const amountIn = (
    parts: readonly Part[],
    id: string,
    amount: 'groupAmount' | 'groupAmountOnHold' = 'groupAmount',
  ) => parts.find(({ userId }) => userId === id)?.[amount] ?? 0
  return people
    .map((person) => {
      const paid = amountIn(payers, person.userId)
      const share = amountIn(splits, person.userId)
      const [paidOnHold, shareOnHold] = [payers, splits].map((parts) =>
        amountIn(parts, person.userId, 'groupAmountOnHold'),
      ) as [number, number]
      const netOnHold = paidOnHold - shareOnHold
      return {
        person,
        paid,
        share,
        net: paid - share - netOnHold,
        netOnHold,
        isOnHold:
          paidOnHold + shareOnHold > 0 &&
          paidOnHold === paid &&
          shareOnHold === share,
      }
    })
    .filter(({ paid, share }) => paid > 0 || share > 0)
    .toSorted(
      (a, b) =>
        Number(b.person.isYou) - Number(a.person.isYou) || b.paid - a.paid,
    )
}

/** One of them in words: what it comes to, and why. */
export function describeChange(
  {
    person: { short, isYou, left },
    paid,
    share,
    net,
    netOnHold,
    isOnHold,
  }: Change,
  currency: string,
  tense: Tense = 'paid',
  /** Whether they said that it isn't right. */
  objects = false,
): { label: string; reason: string } {
  const name = left ? `${short} (left)` : short
  if (isOnHold) {
    return {
      label: `On hold for ${isYou ? 'you' : name}`,
      reason: objects
        ? `${short} ${isYou ? 'say' : 'says'} this isn’t right`
        : `${short} would ${netOnHold > 0 ? 'get this back' : netOnHold < 0 ? 'owe this' : 'be even'}`,
    }
  }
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
  return {
    label: `${name} ${verb}`,
    reason:
      netOnHold === 0
        ? `${short} ${reason}`
        : net * netOnHold > 0
          ? `${money(Math.abs(netOnHold))} more is on hold`
          : `${money(Math.abs(netOnHold))} that ${isYou ? 'you’d' : 'they’d'} ${netOnHold > 0 ? 'get back' : 'owe'} is on hold`,
  }
}
