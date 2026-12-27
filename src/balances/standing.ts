import type { components } from '@/api/schema'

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

/** What each person is owed in all, below 0 when they owe. */
export function netBalances(raw: readonly RawBalance[]): Map<string, number> {
  const net = new Map<string, number>()
  const add = (userId: string, amount: number) =>
    net.set(userId, (net.get(userId) ?? 0) + amount)
  for (const { fromUserId, toUserId, amount } of raw) {
    add(fromUserId, -amount)
    add(toUserId, amount)
  }
  return net
}

/**
 * The payment that is still open from one person to another: waiting, or it
 * didn't arrive. Only the last one counts, so give the newest first, without
 * cancelled ones.
 */
export function openPayment(
  payments: readonly Settlement[],
  payerId: string,
  recipientId: string,
): Settlement | undefined {
  const last = payments.find(
    ({ payer, recipient }) =>
      payer.id === payerId && recipient.id === recipientId,
  )
  return last?.status === 'CONFIRMED' ? undefined : last
}

/**
 * The payments a person has to do something about: check that one arrived, or
 * send one again that didn't. The latter only while there is something to pay.
 */
export function needsAnswer(
  payments: readonly Settlement[],
  raw: readonly RawBalance[],
  userId: string,
): Settlement[] {
  const net = netBalances(raw)
  const onTheWay = payments
    .filter(({ payer, status }) => payer.id === userId && status === 'PENDING')
    .reduce((sum, { amount }) => sum + amount, 0)
  const owes = -(net.get(userId) ?? 0) - onTheWay
  return payments.filter((payment) => {
    const { payer, recipient, status } = payment
    if (recipient.id === userId) return status === 'PENDING'
    return (
      payer.id === userId &&
      status === 'DISPUTED' &&
      openPayment(payments, payer.id, recipient.id) === payment &&
      owes > 0 &&
      (net.get(recipient.id) ?? 0) > 0
    )
  })
}

/**
 * The most the API lets one person pay another now: no more than the one owes
 * in all, or the other is owed in all, less what is waiting for an answer.
 */
export function mostToPay(
  payments: readonly Settlement[],
  raw: readonly RawBalance[],
  payerId: string,
  recipientId: string,
): number {
  const net = netBalances(raw)
  const waiting = (side: 'payer' | 'recipient', userId: string) =>
    payments
      .filter((one) => one[side].id === userId && one.status === 'PENDING')
      .reduce((sum, { amount }) => sum + amount, 0)
  return Math.max(
    0,
    Math.min(
      -(net.get(payerId) ?? 0) - waiting('payer', payerId),
      (net.get(recipientId) ?? 0) - waiting('recipient', recipientId),
    ),
  )
}

/** A payment of the plan with the one still open for it, if any. */
export type PlannedPayment = {
  payerId: string
  payerName: string
  recipientId: string
  recipientName: string
  amount: number
  payment: Settlement | undefined
}

/**
 * The plan's payments, the person's own first, and among those and the rest
 * the ones with a payment to look at. Give the payments newest first.
 */
export function withPayments(
  plan: readonly Payment[],
  payments: readonly Settlement[],
  userId: string,
): PlannedPayment[] {
  const rank = ({ payerId, recipientId, payment }: PlannedPayment) =>
    (payerId === userId || recipientId === userId ? 0 : 2) + (payment ? 0 : 1)
  return plan
    .map((one) => ({
      payerId: one.payerUserId,
      payerName: one.payerDisplayName,
      recipientId: one.recipientUserId,
      recipientName: one.recipientDisplayName,
      amount: one.amount,
      payment: openPayment(payments, one.payerUserId, one.recipientUserId),
    }))
    .toSorted((a, b) => rank(a) - rank(b))
}
