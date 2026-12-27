import type { components } from '@/api/schema'
import { formatMoney, parseAmount, toAmountText } from '@/money/money'
import { equalSplit } from './equalSplit'

type Schemas = components['schemas']
type Named = { userId: string; displayName: string }

export type Person = {
  userId: string
  name: string
  /** For where there is little room: "You", or a first name. */
  short: string
  isYou: boolean
  /** No longer in the group, but still part of this expense. */
  left: boolean
}

/** What is in the form, with amounts as they were typed. */
export type Draft = {
  title: string
  amount: string
  currency: string
  date: string
  category: string
  notes: string
  paidBy: 'one' | 'several' | 'own'
  /** Who paid, when one person did. */
  payer: string
  payments: Readonly<Record<string, string>>
  split: 'equal' | 'exact'
  /** Who shares it, when it's split equally. */
  included: readonly string[]
  shares: Readonly<Record<string, string>>
  /** The order to send people in. The first get what doesn't divide. */
  order: readonly string[]
  payerOrder: readonly string[]
}

type Problem = {
  /** Where to fix it. Without one, it's the amount itself. */
  part?: 'payments' | 'shares'
  text: string
  /** For right below the part. */
  short?: string
  /** What is still to assign. Below 0 when it's too much. */
  gap: number
  /** Whose amount can't be read. */
  userId?: string
}

export type Sums = {
  total: number
  paid: ReadonlyMap<string, number>
  shares: ReadonlyMap<string, number>
  problem?: Problem
}

/** Who can be on an expense: the members, and whoever is `on` it already. */
export function peopleFor(
  members: readonly Named[],
  you: string,
  on: readonly Named[] = [],
): Person[] {
  const active = new Set(members.map(({ userId }) => userId))
  const everyone = new Map(
    [...members, ...on].map(({ userId, displayName }) => [userId, displayName]),
  )
  const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name
  const firstNames = [...everyone.values()].map(firstName)
  return [...everyone]
    .map(([userId, name]) => {
      const first = firstName(name)
      const shared = firstNames.filter((other) => other === first).length > 1
      const isYou = userId === you
      return {
        userId,
        name: isYou ? 'You' : name,
        short: isYou ? 'You' : shared ? name : first,
        isYou,
        left: !active.has(userId),
      }
    })
    .toSorted((a, b) => Number(b.isYou) - Number(a.isYou))
}

export function newDraft(
  people: readonly Person[],
  you: string,
  currency: string,
  date: string,
): Draft {
  const everyone = people.map(({ userId }) => userId)
  return {
    title: '',
    amount: '',
    currency,
    date,
    category: '',
    notes: '',
    paidBy: 'one',
    payer: you,
    payments: {},
    split: 'equal',
    included: everyone,
    shares: {},
    order: everyone,
    payerOrder: everyone,
  }
}

/** A saved expense, back in the form. */
export function draftOf(expense: Schemas['ExpenseDetailDTO']): Draft {
  const { payers, splits, originalCurrency: currency } = expense
  const texts = (
    parts: readonly { userId: string; originalAmount: number }[],
  ) =>
    Object.fromEntries(
      parts.map(({ userId, originalAmount }) => [
        userId,
        toAmountText(originalAmount, currency),
      ]),
    )
  // The API doesn't say so, but then each payment is that person's share.
  const own =
    payers.length === splits.length &&
    splits.every((share) =>
      payers.some(
        ({ userId, originalAmount, groupAmount }) =>
          userId === share.userId &&
          originalAmount === share.originalAmount &&
          groupAmount === share.groupAmount,
      ),
    )
  // Whoever got a unit more has to come first again, or it moves to another:
  // first from an equal split, then from rounding in the group's currency.
  const rate = expense.groupAmount / expense.originalAmount
  const inOrder = (
    parts: readonly {
      userId: string
      originalAmount: number
      groupAmount: number
    }[],
    isEqualSplit: boolean,
  ) => {
    const gain = (part: (typeof parts)[number]) =>
      part.groupAmount - part.originalAmount * rate
    return parts
      .toSorted(
        (a, b) =>
          (isEqualSplit ? b.originalAmount - a.originalAmount : 0) ||
          gain(b) - gain(a),
      )
      .map(({ userId }) => userId)
  }
  const isEqual = expense.splitType === 'EQUAL'
  const order = inOrder(splits, isEqual)

  return {
    title: expense.title,
    amount: toAmountText(expense.originalAmount, currency),
    currency,
    date: expense.expenseDate,
    category: expense.category ?? '',
    notes: expense.notes ?? '',
    paidBy: payers.length === 1 ? 'one' : own ? 'own' : 'several',
    payer: payers[0]?.userId ?? '',
    payments: texts(payers),
    split: isEqual ? 'equal' : 'exact',
    included: order,
    shares: isEqual ? {} : texts(splits),
    order,
    payerOrder: inOrder(payers, false),
  }
}

/** Everyone's payment and share so far, and the first thing that is wrong. */
export function workOut(draft: Draft, people: readonly Person[]): Sums {
  const { currency } = draft
  const total = parseAmount(draft.amount, currency).minorUnits ?? 0

  const typedShares = readParts(draft.shares, people, currency)
  const included = everyone(draft.order, people).filter((userId) =>
    draft.included.includes(userId),
  )
  const parts = equalSplit(total, included.length)
  const shares =
    draft.split === 'exact'
      ? typedShares.amounts
      : new Map(included.map((userId, index) => [userId, parts?.[index] ?? 0]))

  const typedPayments = readParts(draft.payments, people, currency)
  const paid =
    draft.paidBy === 'own'
      ? shares
      : draft.paidBy === 'several'
        ? typedPayments.amounts
        : new Map([[draft.payer, total]])

  return { total, paid, shares, ...findProblem() }

  function findProblem(): { problem?: Problem } {
    if (!total) return { problem: { text: 'Enter an amount first.', gap: 0 } }
    if (draft.paidBy === 'several') {
      const problem = check('payments', typedPayments, 'payments')
      if (problem) return { problem }
    }
    if (draft.split === 'exact') {
      const problem = check('shares', typedShares, 'split')
      return problem ? { problem } : {}
    }
    if (parts) return {}
    const text =
      included.length === 0
        ? 'Pick at least one person to split it with.'
        : `${formatMoney(total, currency)} is too little to split between ${included.length} people.`
    return { problem: { part: 'shares', text, short: text, gap: total } }
  }

  function check(
    part: 'payments' | 'shares',
    { amounts, unread }: ReturnType<typeof readParts>,
    what: string,
  ): Problem | undefined {
    const gap = total - sum(amounts)
    if (unread) {
      const text = `${unread.name}: ${unread.error}.`
      return { part, text, short: text, gap, userId: unread.userId }
    }
    if (gap === 0) return undefined
    const money = formatMoney(Math.abs(gap), currency)
    return gap > 0
      ? {
          part,
          text: `${money} of the ${what} is still missing.`,
          short: `${money} left to assign`,
          gap,
        }
      : {
          part,
          text: `${money} too much in the ${what}.`,
          short: `${money} too much`,
          gap,
        }
  }
}

const sum = (amounts: ReadonlyMap<string, number>) =>
  [...amounts.values()].reduce((total, amount) => total + amount, 0)

/** Reads the amounts that aren't empty or 0, which both mean "not them". */
function readParts(
  texts: Readonly<Record<string, string>>,
  people: readonly Person[],
  currency: string,
) {
  const amounts = new Map<string, number>()
  let unread: { userId: string; name: string; error: string } | undefined
  for (const { userId, name } of people) {
    const text = texts[userId]?.trim() ?? ''
    if (/^0*(\.0*)?$/.test(text)) continue
    const { minorUnits, error } = parseAmount(text, currency)
    if (error === undefined) amounts.set(userId, minorUnits)
    else unread ??= { userId, name, error }
  }
  return { amounts, unread }
}

/** Everyone, with those the order doesn't name at the end. */
const everyone = (order: readonly string[], people: readonly Person[]) => [
  ...order.filter((id) => people.some(({ userId }) => userId === id)),
  ...people.map(({ userId }) => userId).filter((id) => !order.includes(id)),
]

export function toRequest(
  draft: Draft,
  people: readonly Person[],
  { total, paid, shares }: Sums,
): Schemas['ExpenseRequest'] {
  const list = (
    amounts: ReadonlyMap<string, number>,
    order: readonly string[],
    withAmounts: boolean,
  ) =>
    everyone(order, people).flatMap((userId) => {
      const amount = amounts.get(userId)
      if (!amount) return []
      return withAmounts ? { userId, amount } : { userId }
    })
  return {
    title: draft.title.trim(),
    amount: total,
    currency: draft.currency,
    expenseDate: draft.date,
    category: draft.category.trim() || null,
    notes: draft.notes.trim() || null,
    ...(draft.paidBy === 'own'
      ? { eachPaidOwnShare: true }
      : { payers: list(paid, draft.payerOrder, draft.paidBy === 'several') }),
    splitType: draft.split === 'exact' ? 'EXACT' : 'EQUAL',
    splits: list(shares, draft.order, draft.split === 'exact'),
  }
}
