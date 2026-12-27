import { useAccount } from '@/account/useAccount'
import { useGroup } from '@/groups/useGroup'
import { needsAnswer } from './standing'
import { useBalances, useOwnPayments } from './useBalances'

/** The payments in a group that need the person. None once it's archived. */
export function useNeedsAnswer(groupId: string) {
  const you = useAccount().data?.id
  const { canChange } = useGroup(groupId)
  const balances = useBalances(groupId).data
  const payments = useOwnPayments(groupId).data
  if (!you || !canChange || !balances || !payments) return []
  return needsAnswer(payments, balances.raw, you)
}
