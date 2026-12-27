import { formatMoney } from '@/money/money'
import type { Draft, Person, Sums } from './draft'

export type Outcome = {
  label: string
  /** What changes for the person. Missing when it can't be worked out. */
  amount: number | undefined
  note: string
  tone: 'you' | 'other' | 'settled'
}

/** What saving the expense does for the person, or what is still wrong. */
export function describeOutcome(
  draft: Draft,
  people: readonly Person[],
  { total, paid, shares, problems }: Sums,
): Outcome {
  if (problems.amount?.isTooLarge) {
    return {
      label: 'Too large',
      amount: undefined,
      note: 'Enter a smaller amount to see what changes.',
      tone: 'settled',
    }
  }
  const you = people.find(({ isYou }) => isYou)?.userId ?? ''
  const share = shares.get(you) ?? 0
  // Before there is an amount, it goes by who pays.
  const net = total
    ? (paid.get(you) ?? 0) - share
    : draft.paidBy === 'one' && draft.payer !== you
      ? -1
      : 1
  const payers = people.filter(({ userId, isYou }) =>
    total
      ? !isYou && paid.has(userId)
      : draft.paidBy === 'one' && draft.payer === userId,
  )
  const wrong = [
    problems.payments && `Paid by: ${problems.payments.text}.`,
    problems.shares && `Split: ${problems.shares.text}.`,
  ].filter(Boolean)

  return {
    label:
      net > 0
        ? 'You’ll be owed'
        : net < 0
          ? `You’ll owe ${(payers.length === 1 && payers[0]?.short) || 'them'}`
          : 'Changes nothing for you',
    amount: total ? Math.abs(net) : 0,
    note: !total
      ? 'Type an amount to see what changes.'
      : wrong.length > 0
        ? wrong.join(' ')
        : share
          ? `Your share is ${formatMoney(share, draft.currency)}.`
          : 'You have no share in this.',
    tone: net > 0 ? 'you' : net < 0 ? 'other' : 'settled',
  }
}
