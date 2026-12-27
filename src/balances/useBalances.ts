import { useQuery } from '@tanstack/react-query'

import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'
import { claimsOn } from './standing'

export function useBalances(groupId: string) {
  return useQuery({
    queryKey: ['groups', groupId, 'balances'],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/balances', {
          params: { path: { groupId } },
        }),
      ),
  })
}

/** Payments the person still has to confirm or dispute. */
export function useClaims(groupId: string) {
  const userId = useAccount().data?.id ?? ''
  return useQuery({
    queryKey: ['groups', groupId, 'settlements', 'claims', userId],
    enabled: userId !== '',
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/settlements', {
          params: {
            path: { groupId },
            query: { status: ['PENDING'], userId, size: 100 },
          },
        }),
      ),
    select: ({ content }) => claimsOn(content, userId),
  })
}
