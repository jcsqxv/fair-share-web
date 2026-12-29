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

/** The payment from one person to another that is still open, if any. */
export const openPayment = (
  payments: readonly Settlement[],
  payerId: string,
  recipientId: string,
): Settlement | undefined =>
  payments.find(
    ({ open, payer, recipient }) =>
      open && payer.id === payerId && recipient.id === recipientId,
  )

/**
 * Whether the person has to do something about a payment: check that it
 * arrived, or send new proof of one that didn't.
 */
export const needsAnswer = ({ status, canConfirm, canSendProof }: Settlement) =>
  canSendProof || (canConfirm && status === 'PENDING')

/** What a group's first page shows about a payment, the most pressing first. */
export type PaymentNotice = {
  kind: 'fix' | 'check' | 'waiting'
  payment: Settlement
}

/**
 * The person's one payment to show beside what they owe in all, the oldest of
 * the most pressing kind, and whether to offer to pay. Not while a payment
 * shows, so that nobody pays twice.
 */
export function ownStanding(
  payments: readonly Settlement[] | undefined,
  userId: string,
  { total, canChange }: { total: number; canChange: boolean },
): { notice: PaymentNotice | undefined; canPay: boolean } {
  const oldestFirst = (payments ?? [])
    .filter(({ open }) => open)
    .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt))
  const first = (
    kind: PaymentNotice['kind'],
    is: (one: Settlement) => boolean,
  ): PaymentNotice | undefined => {
    const payment = oldestFirst.find(is)
    return payment && { kind, payment }
  }
  const notice =
    first('fix', ({ canSendProof }) => canSendProof) ??
    first('check', (one) => one.canConfirm && one.status === 'PENDING') ??
    first(
      'waiting',
      ({ status, payer }) => status === 'PENDING' && payer.id === userId,
    )
  return {
    notice,
    // Until it's known what was paid, the person could be told to pay twice.
    canPay: total < 0 && canChange && payments !== undefined && !notice,
  }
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
  /** Whether one the other way is still open. */
  isOpenBack: boolean
}

/**
 * The plan's payments, the person's own first, and among those and the rest
 * the ones with a payment to look at.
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
      isOpenBack:
        openPayment(payments, one.recipientUserId, one.payerUserId) !==
        undefined,
    }))
    .toSorted((a, b) => rank(a) - rank(b))
}
