import type { components } from '@/api/schema'
import { formatAmount } from '@/money/money'
import type { Person } from './draft'

type Expense = components['schemas']['ExpenseDetailDTO']

/** Whether something was paid, or will be each time. */
export type Tense = 'paid' | 'pays'

/** The verb for "you" and for several people, and for one other. */
export const verbs = {
  paid: { you: 'paid', other: 'paid', is: 'was' },
  pays: { you: 'pay', other: 'pays', is: 'is' },
}

const list = new Intl.ListFormat('en-GB', { type: 'conjunction' })
const MOST_NAMES = 3

/** "you", "Kofi and Esi" or "5 people". */
function nameAll(people: readonly Person[]): string {
  return people.length > MOST_NAMES
    ? `${people.length} people`
    : list.format(people.map(({ short, isYou }) => (isYou ? 'you' : short)))
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** Who paid and how it was split, such as "You paid, split equally". */
export function describePaid(
  expense: Pick<
    Expense,
    'payers' | 'splitType' | 'groupAmount' | 'groupCurrency'
  > & { splits: readonly { userId: string }[] },
  people: readonly Person[],
  /** "pays" for one that repeats, as it is still to come. */
  tense: Tense = 'paid',
): string {
  const { payers, splits, splitType, groupAmount, groupCurrency } = expense
  const inIt = (parts: readonly { userId: string }[]) =>
    people.filter((one) => parts.some(({ userId }) => userId === one.userId))
  const sharers = inIt(splits)
  const isEveryone = people.every(
    (person) => person.left || sharers.includes(person),
  )
  const how =
    sharers.length === 1
      ? `all for ${nameAll(sharers)}`
      : splitType !== 'EQUAL'
        ? 'split by exact amounts'
        : isEveryone
          ? 'split equally'
          : `split equally between ${nameAll(sharers)}`

  const who = inIt(payers)
  const { you, other } = verbs[tense]
  const own = payers.find(({ userId }) =>
    who.some((person) => person.isYou && person.userId === userId),
  )?.groupAmount
  // With only others, the rows below say how much each paid.
  if (own === undefined || who.length === 1) {
    const verb = who.length > 1 || own !== undefined ? you : other
    return `${capital(nameAll(who))} ${verb}, ${how}`
  }
  const money = (amount: number) => formatAmount(amount, groupCurrency)
  const others = who.filter(({ isYou }) => !isYou)
  // The rows below say how much each paid.
  const theirs =
    others.length > 1
      ? [`${others.length} others ${you} ${money(groupAmount - own)}`]
      : others.map(
          ({ userId, short }) =>
            `${short} ${other} ${money(payers.find((one) => one.userId === userId)?.groupAmount ?? 0)}`,
        )
  return `${[`You ${you} ${money(own)}`, ...theirs].join(', ')}. ${capital(how)}`
}
