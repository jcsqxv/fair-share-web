import { formatAmount } from '@/money/money'
import type { Draft, Person, Sums } from './draft'

export type Outcome = {
  label: string
  /** What changes for the person, or what is still to assign. */
  amount: number
  note: string
  told: string
  /** Whether the amount is something the person has to pay. */
  owes: boolean
}

const MOST_NAMES = 3
const list = new Intl.ListFormat('en-GB', { type: 'conjunction' })

/** What saving the expense will do, or why it can't be saved yet. */
export function describeOutcome(
  draft: Draft,
  people: readonly Person[],
  { paid, shares, problem }: Sums,
): Outcome {
  if (problem) {
    return {
      label: 'It doesn’t add up yet',
      amount: Math.abs(problem.gap),
      note: problem.text,
      told: '',
      owes: false,
    }
  }

  const on = people.filter(
    ({ userId }) => paid.get(userId) || shares.get(userId),
  )
  const net = ({ userId }: Person) =>
    (paid.get(userId) ?? 0) - (shares.get(userId) ?? 0)
  const you = on.find(({ isYou }) => isYou)
  const yours = you ? net(you) : 0

  const others = on.filter(({ isYou }) => !isYou)
  const changes = others
    .filter((person) => net(person) !== 0)
    .map(
      (person) =>
        `${person.short} ${net(person) > 0 ? 'is owed' : 'owes'} ${formatAmount(Math.abs(net(person)), draft.currency)}`,
    )

  // Someone who left hears nothing more from the group.
  const hear = others.filter(({ left }) => !left)
  const told =
    hear.length === 0
      ? ''
      : hear.length > MOST_NAMES
        ? `${hear.length} people will be told.`
        : `${list.format(hear.map(({ short }) => short))} will be told.`

  if (changes.length === 0 && yours === 0) {
    return {
      label: 'Nobody owes anybody',
      amount: 0,
      note:
        draft.paidBy === 'own'
          ? 'Everyone has paid for themselves, so balances don’t move. It’s saved as a record.'
          : 'What each person paid is exactly their share.',
      told,
      owes: false,
    }
  }
  return {
    label:
      yours > 0
        ? 'You’ll be owed'
        : yours < 0
          ? 'You’ll owe'
          : 'Nothing changes for you',
    amount: Math.abs(yours),
    note: `${changes.slice(0, MOST_NAMES).join(', ')}${
      changes.length > MOST_NAMES
        ? `, and ${changes.length - MOST_NAMES} more`
        : ''
    }.`,
    told,
    owes: yours < 0,
  }
}
