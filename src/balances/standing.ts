import type { components } from '@/api/schema'

type RawBalance = components['schemas']['RawBalanceDTO']
type Settlement = components['schemas']['SettlementDTO']

export type PersonalBalance = {
  userId: string
  name: string
  /** Above 0 when they owe the person, below 0 when the person owes them. */
  amount: number
}

/** The debts between one person and each of the others, largest first. */
export function personalBalances(
  raw: readonly RawBalance[],
  userId: string,
): PersonalBalance[] {
  return raw
    .flatMap((debt) => {
      if (debt.toUserId === userId) {
        return {
          userId: debt.fromUserId,
          name: debt.fromDisplayName,
          amount: debt.amount,
        }
      }
      if (debt.fromUserId === userId) {
        return {
          userId: debt.toUserId,
          name: debt.toDisplayName,
          amount: -debt.amount,
        }
      }
      return []
    })
    .toSorted((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
}

/** The payments made to a person. The API also lists the ones they made. */
export const claimsOn = (payments: readonly Settlement[], userId: string) =>
  payments.filter(({ recipient }) => recipient.id === userId)
