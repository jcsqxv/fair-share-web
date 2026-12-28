import type { components } from '@/api/schema'
import { dueFrom, scheduleFrom, todayInUtc, type Frequency } from './schedule'

type Schemas = components['schemas']
type Recurring = Schemas['RecurringExpenseDTO']
type Request = Schemas['RecurringExpenseRequest']

/** How often to add it, as chosen in the form. */
export type Repeat = { frequency: Frequency; endDate: string }

/** The form's expense, made to repeat from its date. */
export function toRecurring(
  { expenseDate, ...expense }: Schemas['ExpenseRequest'],
  { frequency, endDate }: Repeat,
  /** The one it replaces. Its schedule stays as it is until it's changed. */
  before?: Recurring,
): Request {
  const isSame =
    before?.frequency === frequency && nextDateOf(before) === expenseDate
  return {
    ...expense,
    ...(isSame
      ? {
          frequency,
          dayOfMonth: before.dayOfMonth,
          startDate: before.startDate,
        }
      : scheduleFrom(frequency, expenseDate)),
    endDate: endDate || null,
  }
}

/** When the next one is, or would be if it were on. */
export const nextDateOf = (recurring: Recurring): string =>
  dueFrom(recurring, todayInUtc()) ?? ''

/** Who is on it, but no longer in the group. */
export function whoLeft(
  recurring: Recurring,
  members: readonly { userId: string }[],
): Schemas['UserSummaryDTO'][] {
  const active = new Set(members.map(({ userId }) => userId))
  const everyone = [
    ...recurring.pausedMembers,
    ...[...recurring.payers, ...recurring.splits].map(({ user }) => user),
  ]
  return [...new Map(everyone.map((user) => [user.id, user])).values()].filter(
    ({ id }) => !active.has(id),
  )
}

/**
 * The same without those who left. Nothing when that leaves money to assign:
 * a payment of theirs, an exact share, or everything.
 */
export function without(
  recurring: Recurring,
  left: readonly { id: string }[],
): Request | undefined {
  const isGone = ({ user }: Schemas['RecurringExpensePartDTO']) =>
    left.some(({ id }) => id === user.id)
  const { eachPaidOwnShare, payers, splitType } = recurring
  const splits = recurring.splits.filter((share) => !isGone(share))
  if (
    splits.length === 0 ||
    (!eachPaidOwnShare && payers.some(isGone)) ||
    (splitType === 'EXACT' && splits.length < recurring.splits.length)
  ) {
    return undefined
  }
  const toPart = ({ user, amount }: Schemas['RecurringExpensePartDTO']) => ({
    userId: user.id,
    ...(amount == null ? {} : { amount }),
  })
  const { title, amount, currency, category, notes } = recurring
  const { frequency, dayOfMonth, startDate, endDate, version } = recurring
  return {
    title,
    amount,
    currency,
    category,
    notes,
    ...(eachPaidOwnShare
      ? { eachPaidOwnShare }
      : { payers: payers.map(toPart) }),
    splitType,
    splits: splits.map(toPart),
    frequency,
    dayOfMonth,
    startDate,
    endDate,
    version,
  }
}
