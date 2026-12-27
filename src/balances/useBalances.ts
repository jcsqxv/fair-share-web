import { useQuery } from '@tanstack/react-query'

import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'
import { claimsOn, sentBy } from './standing'

type Settlement = components['schemas']['SettlementDTO']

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

/** The person's own payments that wait for an answer, in both directions. */
function useOwnPending(
  groupId: string,
  pick: (payments: readonly Settlement[], userId: string) => Settlement[],
) {
  const userId = useAccount().data?.id ?? ''
  return useQuery({
    queryKey: ['groups', groupId, 'settlements', 'claims', userId],
    enabled: userId !== '',
    queryFn: () => readPending(groupId, userId),
    select: (payments) => pick(payments, userId),
  })
}

/** Payments the person still has to confirm or dispute. */
export const useClaims = (groupId: string) => useOwnPending(groupId, claimsOn)

/** Payments the person made that others still have to confirm. */
export const useSent = (groupId: string) => useOwnPending(groupId, sentBy)

/** Every payment in the group that waits for an answer. */
export function usePending(groupId: string) {
  return useQuery({
    queryKey: ['groups', groupId, 'settlements', 'pending'],
    queryFn: () => readPending(groupId),
  })
}

/** All pages of them: a missing one could be paid twice. */
async function readPending(
  groupId: string,
  userId?: string,
): Promise<Settlement[]> {
  const read = (page: number) =>
    unwrap(
      api.GET('/api/v1/groups/{groupId}/settlements', {
        params: {
          path: { groupId },
          query: {
            status: ['PENDING'],
            page,
            size: 100,
            ...(userId && { userId }),
          },
        },
      }),
    )
  const first = await read(0)
  const all = [...first.content]
  for (let page = 1; page < first.page.totalPages; page++) {
    all.push(...(await read(page)).content)
  }
  return all
}
