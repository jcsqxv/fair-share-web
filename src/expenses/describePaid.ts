import type { components } from '@/api/schema'
import { formatAmount } from '@/money/money'
import type { Person } from './draft'

type Expense = components['schemas']['ExpenseDetailDTO']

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
    'payers' | 'splits' | 'splitType' | 'groupAmount' | 'groupCurrency'
  >,
  people: readonly Person[],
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
  const own = payers.find(({ userId }) =>
    who.some((person) => person.isYou && person.userId === userId),
  )?.groupAmount
  // With only others, the rows below say how much each paid.
  if (own === undefined || who.length === 1) {
    return `${capital(nameAll(who))} paid, ${how}`
  }
  const money = (amount: number) => formatAmount(amount, groupCurrency)
  const others = who.filter(({ isYou }) => !isYou)
  const theirs =
    others.length > MOST_NAMES
      ? [`${others.length} others paid ${money(groupAmount - own)}`]
      : others.map(
          ({ userId, short }) =>
            `${short} paid ${money(payers.find((one) => one.userId === userId)?.groupAmount ?? 0)}`,
        )
  return `${[`You paid ${money(own)}`, ...theirs].join(', ')}. ${capital(how)}`
}
