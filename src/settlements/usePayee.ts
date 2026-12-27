import { mostToPay, openPayment } from '@/balances/standing'
import { useAllPayments, useBalances } from '@/balances/useBalances'
import { usePeople } from '@/balances/usePeople'

export type Payee = {
  userId: string
  name: string
  /** What the plan has the person pay them, or 0. */
  planned: number
  /** The most the API accepts now. */
  most: number
}

/** Whom the person can pay in a group, and how it stands with one of them. */
export function usePayee(groupId: string, userId: string) {
  const { you, shapes, nameOf } = usePeople(groupId)
  const balances = useBalances(groupId)
  const payments = useAllPayments(groupId)

  const { raw = [], simplified = [] } = balances.data ?? {}
  const made = payments.data ?? []
  const names = new Map(
    raw.flatMap((one) => [
      [one.fromUserId, one.fromDisplayName] as const,
      [one.toUserId, one.toDisplayName] as const,
    ]),
  )
  const payee = (id: string): Payee => ({
    userId: id,
    // Empty for somebody who was never in the group.
    name: nameOf(id, names.get(id) ?? ''),
    planned:
      simplified.find(
        (one) => one.payerUserId === you && one.recipientUserId === id,
      )?.amount ?? 0,
    most: mostToPay(made, raw, you, id),
  })
  const known = payee(userId)

  return {
    you,
    shapes,
    balances,
    payments,
    /** Undefined when `userId` is nobody the person could pay. */
    to: known.name && userId !== you ? known : undefined,
    /** The last payment to them, while it waits or when it didn't arrive. */
    open: openPayment(made, you, userId),
    everyone: [...names.keys()]
      .map(payee)
      .filter(
        ({ userId: id, most }) =>
          most > 0 && openPayment(made, you, id)?.status !== 'PENDING',
      )
      .toSorted((a, b) => b.planned - a.planned || b.most - a.most),
  }
}
