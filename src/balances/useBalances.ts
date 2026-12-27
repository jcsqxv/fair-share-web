import { useQuery } from '@tanstack/react-query'

import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'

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

/**
 * The person's own payments in a group, sent and received, the newest first.
 * Cancelled ones are left out, as nothing came of them.
 */
export function useOwnPayments(groupId: string) {
  const userId = useAccount().data?.id ?? ''
  return useQuery({
    queryKey: ['groups', groupId, 'settlements', 'own', userId],
    enabled: userId !== '',
    queryFn: () =>
      readPayments(groupId, ['PENDING', 'CONFIRMED', 'DISPUTED'], userId),
  })
}

/** Every payment in the group that waits for an answer. */
export function usePending(groupId: string) {
  return useQuery({
    queryKey: ['groups', groupId, 'settlements', 'pending'],
    queryFn: () => readPayments(groupId, ['PENDING']),
  })
}

/** All pages of them: a missing one could be paid twice. */
async function readPayments(
  groupId: string,
  status: Settlement['status'][],
  userId?: string,
): Promise<Settlement[]> {
  const read = (page: number) =>
    unwrap(
      api.GET('/api/v1/groups/{groupId}/settlements', {
        params: {
          path: { groupId },
          query: {
            status,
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
