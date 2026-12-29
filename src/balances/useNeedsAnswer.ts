import { needsAnswer } from './standing'
import { useOwnPayments } from './useBalances'

/** The payments in a group that need the person. None once it's archived. */
export const useNeedsAnswer = (groupId: string) =>
  (useOwnPayments(groupId).data ?? []).filter(needsAnswer)
