import type { components } from '@/api/schema'
import {
  formatAmount,
  formatMoney,
  isTooLarge,
  MAX_AMOUNT,
  parseAmount,
  toAmountText,
} from '@/money/money'
import { equalSplit, shareOut } from './equalSplit'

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
  /** How often, from that date on. Empty for an expense that is added once. */
  repeats: Schemas['RecurringExpenseDTO']['frequency'] | ''
  /** The last day it can be added on. It goes on without one. */
  endDate: string
  category: string
  notes: string
  paidBy: 'one' | 'several'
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
  /**
   * Whether payments that match the shares are sent as "each paid their own".
   * Not for one saved otherwise, as converting it could move a unit.
   */
  canBeOwn: boolean
}

type Problem = {
  text: string
  /** Whose amount can't be read. */
  userId?: string
  /** Whether it's over the most the API takes. */
  isTooLarge?: boolean
}

export type Sums = {
  total: number
  /** Where the total comes from while no amount is typed. */
  addedUpFrom: 'payments' | 'shares' | undefined
  /** With what filled itself in, and without anyone who has nothing. */
  paid: ReadonlyMap<string, number>
  shares: ReadonlyMap<string, number>
  /** Who takes what is left, as they have nothing typed. */
  rest: { payments: readonly string[]; shares: readonly string[] }
  problems: { amount?: Problem; payments?: Problem; shares?: Problem }
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name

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
    repeats: '',
    endDate: '',
    category: 'Other',
    notes: '',
    paidBy: 'one',
    payer: you,
    payments: {},
    split: 'equal',
    included: everyone,
    shares: {},
    order: everyone,
    payerOrder: everyone,
    canBeOwn: true,
  }
}

/** A saved expense, back in the form. */
export function draftOf(
  expense: Pick<
    Schemas['ExpenseDetailDTO'],
    | 'title'
    | 'originalAmount'
    | 'originalCurrency'
    | 'groupAmount'
    | 'payers'
    | 'splitType'
    | 'expenseDate'
    | 'category'
    | 'notes'
  > & { splits: Schemas['ExpenseDetailDTO']['payers'] },
  people: readonly Person[],
): Draft {
  const { payers, splits, originalCurrency: currency } = expense
  // A zero for everyone else, or they would take what a new amount leaves.
  const texts = (
    parts: readonly { userId: string; originalAmount: number }[],
  ) =>
    Object.fromEntries([
      ...people.map(({ userId }) => [userId, '0']),
      ...parts.map(({ userId, originalAmount }) => [
        userId,
        toAmountText(originalAmount, currency),
      ]),
    ])
  // The API doesn't say so, but then each payment is that person's share.
  const isOwn = splits.every((share) =>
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
    repeats: '',
    endDate: '',
    category: expense.category ?? '',
    notes: expense.notes ?? '',
    paidBy: payers.length === 1 ? 'one' : 'several',
    payer: payers[0]?.userId ?? '',
    payments: payers.length === 1 ? {} : texts(payers),
    split: isEqual ? 'equal' : 'exact',
    included: order,
    shares: isEqual ? {} : texts(splits),
    order,
    payerOrder: inOrder(payers, false),
    canBeOwn: isOwn,
  }
}

/** Whether anything in the form differs from what it started with. */
export const isChanged = (draft: Draft, start: Draft) =>
  JSON.stringify(entered(draft)) !== JSON.stringify(entered(start))

/** What the form shows as entered, leaving out what is hidden. */
function entered(draft: Draft) {
  const texts = (typed: Readonly<Record<string, string>>) =>
    Object.entries(typed)
      .map(([userId, text]) => [userId, text.trim()])
      .filter(([, text]) => text)
      .toSorted()
  return [
    draft.title.trim(),
    draft.amount.trim(),
    draft.currency,
    draft.date,
    draft.repeats,
    draft.repeats && draft.endDate,
    draft.category,
    draft.notes.trim(),
    draft.paidBy,
    draft.paidBy === 'one' ? draft.payer : texts(draft.payments),
    draft.split,
    draft.split === 'equal' ? draft.included.toSorted() : texts(draft.shares),
  ]
}

/** Everyone's payment and share so far, and what is wrong. */
export function workOut(draft: Draft, people: readonly Person[]): Sums {
  const { currency } = draft
  const payments =
    draft.paidBy === 'several'
      ? readParts(draft.payments, draft.payerOrder, people, currency)
      : undefined
  const exact =
    draft.split === 'exact'
      ? readParts(draft.shares, draft.order, people, currency)
      : undefined

  const problems: Sums['problems'] = {}
  let total = 0
  let addedUpFrom: Sums['addedUpFrom']
  if (draft.amount.trim()) {
    const { minorUnits, error } = readAmount(draft.amount, currency)
    if (error === undefined) total = minorUnits
    else {
      problems.amount = {
        text: error,
        isTooLarge: isTooLarge(draft.amount, currency),
      }
    }
  } else {
    const [paid, shared] = [payments?.sum ?? 0, exact?.sum ?? 0]
    total = Math.max(paid, shared)
    if (total > MAX_AMOUNT) {
      problems.amount = {
        text: `Enter at most ${formatMoney(MAX_AMOUNT, currency)}`,
        isTooLarge: true,
      }
      total = 0
    } else if (total > 0) {
      addedUpFrom = shared >= paid ? 'shares' : 'payments'
    } else problems.amount = { text: 'Enter an amount' }
  }

  const paid = payments && fillIn(payments, total, currency)
  // They left the group, and nobody took over yet.
  const isPayerGone =
    draft.paidBy === 'one' &&
    people.every(({ userId }) => userId !== draft.payer)
  if (isPayerGone) problems.payments = { text: 'Choose who paid' }
  const shares = exact ? fillIn(exact, total, currency) : splitEqually()
  if (total > 0) {
    if (paid?.problem) problems.payments = paid.problem
    if (shares.problem) problems.shares = shares.problem
  }
  return {
    total,
    addedUpFrom,
    paid:
      paid?.amounts ??
      new Map(total > 0 && !isPayerGone ? [[draft.payer, total]] : []),
    shares: shares.amounts,
    rest: { payments: paid?.rest ?? [], shares: shares.rest },
    problems,
  }

  function splitEqually(): ReturnType<typeof fillIn> {
    const included = everyone(draft.order, people).filter((userId) =>
      draft.included.includes(userId),
    )
    const parts = equalSplit(total, included.length)
    return {
      amounts: new Map(
        parts?.map((amount, index) => [included[index] ?? '', amount]),
      ),
      rest: [],
      problem: parts
        ? undefined
        : {
            text:
              included.length === 0
                ? 'Choose at least one person'
                : `${formatMoney(total, currency)} is too little to split between ${included.length} people`,
          },
    }
  }
}

/** Reads an amount that may still be typed, so "12." is 12. */
const readAmount = (text: string, currency: string) =>
  parseAmount(text.trim().replace(/\.$/, ''), currency)

/** Reads the amounts that are typed. A 0 means "not them". */
function readParts(
  texts: Readonly<Record<string, string>>,
  order: readonly string[],
  people: readonly Person[],
  currency: string,
) {
  const amounts = new Map<string, number>()
  const free: string[] = []
  let unread: Problem | undefined
  for (const userId of everyone(order, people)) {
    const text = texts[userId]?.trim() ?? ''
    if (!text) free.push(userId)
    else if (!/^0*(\.0*)?$/.test(text)) {
      const { minorUnits, error } = readAmount(text, currency)
      if (error === undefined) amounts.set(userId, minorUnits)
      else {
        const name = people.find((one) => one.userId === userId)?.short
        unread ??= { userId, text: `${name}: ${error}` }
      }
    }
  }
  const sum = [...amounts.values()].reduce((all, amount) => all + amount, 0)
  return { amounts, free, unread, sum }
}

/** Shares what is left between whoever has nothing typed. */
function fillIn(
  { amounts, free, unread, sum }: ReturnType<typeof readParts>,
  total: number,
  currency: string,
): {
  amounts: ReadonlyMap<string, number>
  rest: readonly string[]
  problem: Problem | undefined
} {
  const gap = total - sum
  const parts = shareOut(Math.max(gap, 0), free.length)
  const filled = free.flatMap((userId, index): [string, number][] =>
    parts[index] ? [[userId, parts[index]]] : [],
  )
  const amount = formatAmount(Math.abs(gap), currency)
  return {
    amounts: new Map([...amounts, ...filled]),
    rest: filled.map(([userId]) => userId),
    problem:
      unread ??
      (gap < 0
        ? { text: `${amount} too much` }
        : gap > 0 && free.length === 0
          ? { text: `${amount} left` }
          : undefined),
  }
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
  // The API then converts each payment exactly as the share it is.
  const isOwn =
    draft.canBeOwn &&
    paid.size > 1 &&
    paid.size === shares.size &&
    [...paid].every(([userId, amount]) => shares.get(userId) === amount)
  return {
    title: draft.title.trim(),
    amount: total,
    currency: draft.currency,
    expenseDate: draft.date,
    category: draft.category.trim() || null,
    notes: draft.notes.trim() || null,
    ...(isOwn
      ? { eachPaidOwnShare: true }
      : { payers: list(paid, draft.payerOrder, draft.paidBy === 'several') }),
    splitType: draft.split === 'exact' ? 'EXACT' : 'EQUAL',
    splits: list(shares, draft.order, draft.split === 'exact'),
  }
}
