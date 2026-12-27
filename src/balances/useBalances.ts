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

/** Every payment in the group that waits for an answer. */
export function usePending(groupId: string) {
  return useQuery({
    queryKey: ['groups', groupId, 'settlements', 'pending'],
    queryFn: async () => {
      const read = (page: number) =>
        unwrap(
          api.GET('/api/v1/groups/{groupId}/settlements', {
            params: {
              path: { groupId },
              query: { status: ['PENDING'], page, size: 100 },
            },
          }),
        )
      // All of them: a missing one could be paid twice.
      const first = await read(0)
      const all = [...first.content]
      for (let page = 1; page < first.page.totalPages; page++) {
        all.push(...(await read(page)).content)
      }
      return all
    },
  })
}
