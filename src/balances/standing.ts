import type { components } from '@/api/schema'
import type { Person } from '@/expenses/draft'

type Payment = components['schemas']['SimplifiedPaymentDTO']
type RawBalance = components['schemas']['RawBalanceDTO']
type Settlement = components['schemas']['SettlementDTO']

export type PersonalBalance = {
  userId: string
  name: string
  /** Above 0 when they owe the person, below 0 when the person owes them. */
  amount: number
}

/**
 * Who pays a person in the plan, and whom they pay, largest first. Unlike the
 * debts from before the plan, it's what the API lets each of them settle.
 */
export function plannedWith(
  plan: readonly Payment[],
  userId: string,
): PersonalBalance[] {
  return plan
    .flatMap((payment) => {
      if (payment.recipientUserId === userId) {
        return {
          userId: payment.payerUserId,
          name: payment.payerDisplayName,
          amount: payment.amount,
        }
      }
      if (payment.payerUserId === userId) {
        return {
          userId: payment.recipientUserId,
          name: payment.recipientDisplayName,
          amount: -payment.amount,
        }
      }
      return []
    })
    .toSorted((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
}

export type MemberBalance = {
  person: Person
  userId: string
  /** Above 0 when they are owed, below 0 when they owe. */
  amount: number
}

/** What each person owes or is owed in all, the largest first. */
export function memberBalances(
  raw: readonly RawBalance[],
  people: readonly Person[],
): MemberBalance[] {
  const net = new Map<string, number>()
  const add = (userId: string, amount: number) =>
    net.set(userId, (net.get(userId) ?? 0) + amount)
  for (const { fromUserId, toUserId, amount } of raw) {
    add(fromUserId, -amount)
    add(toUserId, amount)
  }
  return people
    .map((person) => ({
      person,
      userId: person.userId,
      amount: net.get(person.userId) ?? 0,
    }))
    .toSorted((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
}

/** The payments made to a person. The API also lists the ones they made. */
export const claimsOn = (payments: readonly Settlement[], userId: string) =>
  payments.filter(({ recipient }) => recipient.id === userId)

/** The payments a person made. */
export const sentBy = (payments: readonly Settlement[], userId: string) =>
  payments.filter(({ payer }) => payer.id === userId)

/** A payment of the plan with what was recorded for it, or only the latter. */
export type PlannedPayment = {
  payerId: string
  recipientId: string
  amount: number
  recorded: Settlement | undefined
}

/**
 * The plan's payments with those recorded for them, the person's own first,
 * and the recorded ones that no longer belong to it. The API keeps to one
 * waiting payment for each payer and recipient.
 */
export function matchPlan(
  plan: readonly Payment[],
  recorded: readonly Settlement[],
  userId: string,
): { planned: PlannedPayment[]; others: PlannedPayment[] } {
  const planned = plan.map((payment) => ({
    payerId: payment.payerUserId,
    recipientId: payment.recipientUserId,
    amount: payment.amount,
    recorded: recorded.find(
      ({ payer, recipient }) =>
        payer.id === payment.payerUserId &&
        recipient.id === payment.recipientUserId,
    ),
  }))
  const others = recorded
    .filter((one) => !planned.some((payment) => payment.recorded === one))
    .map((one) => ({
      payerId: one.payer.id,
      recipientId: one.recipient.id,
      amount: one.amount,
      recorded: one,
    }))
  const rank = ({ payerId, recipientId }: PlannedPayment) =>
    payerId === userId ? 0 : recipientId === userId ? 1 : 2
  const byRank = (a: PlannedPayment, b: PlannedPayment) => rank(a) - rank(b)
  return {
    planned: planned.toSorted(byRank),
    others: others.toSorted(byRank),
  }
}
