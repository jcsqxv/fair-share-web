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
