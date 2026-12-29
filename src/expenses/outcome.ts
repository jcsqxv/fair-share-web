import { shownMoney } from '@/money/money'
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
    problems.shares && `Shared by: ${problems.shares.text}.`,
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
        : explain(),
    tone: net > 0 ? 'you' : net < 0 ? 'other' : 'settled',
  }

  /** The person's own case: who paid, their share, and what follows. */
  function explain(): string {
    const money = (amount: number) => shownMoney(amount, draft.currency)
    const own = paid.get(you) ?? 0
    // What repeats hasn't been paid yet.
    const repeats = Boolean(draft.repeats)

    if (own) {
      const youPaid = `You ${repeats ? 'pay' : 'paid'} ${money(own)}`
      if (!net) return `${youPaid}, which is your share.`
      if (!share && payers.length === 0) {
        return `${youPaid} and have no share, so you’re owed all of it.`
      }
      const then = `so you${net > 0 ? '’re owed' : ' owe'} ${money(Math.abs(net))}.`
      return share
        ? `${youPaid} and your share is ${money(share)}, ${then}`
        : `${youPaid} and have no share, ${then}`
    }
    if (!share) return 'You have no share in this.'

    const [first, second] = payers
    const only = payers.length === 1 ? first?.short : undefined
    const who = only
      ? `${only} ${repeats ? 'pays' : 'paid'} ${money(total)}`
      : `${
          payers.length === 2
            ? `${first?.short} and ${second?.short}`
            : `${first?.short} and ${payers.length - 1} others`
        } ${repeats ? 'pay' : 'paid'}`
    return `${who}. Your share is ${money(share)}, so you owe ${only ? `${only} ` : ''}${money(share)}.`
  }
}
