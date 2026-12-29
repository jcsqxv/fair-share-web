import { queryOptions, useQuery } from '@tanstack/react-query'

import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'
import { usePagedList } from '@/lists/usePagedList'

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

/** Only these can be open. Disputed ones can be closed as well. */
const unsettled: Settlement['status'][] = ['PENDING', 'DISPUTED']

const openPayments = (groupId: string) =>
  queryOptions({
    queryKey: ['groups', groupId, 'settlements', 'all'],
    queryFn: () => readPayments(groupId, unsettled),
  })

/** The payments in a group that may still be open, the newest first. */
export const useAllPayments = (groupId: string) =>
  useQuery(openPayments(groupId))

/**
 * Those the person sent or receives, out of the same answer. None until it's
 * known who they are.
 */
export function useOwnPayments(groupId: string) {
  const you = useAccount().data?.id
  return useQuery({
    ...openPayments(groupId),
    select: (all) =>
      all.filter(({ payer, recipient }) =>
        [payer.id, recipient.id].some((id) => id === you),
      ),
  })
}

type PaymentFilters = {
  query: string
  status: string
  userId: string
  sort: string
}

const paymentSorts: Record<string, string> = {
  oldest: 'createdAt,asc',
  largest: 'amount,desc',
}

/** The payments of a group that match, ten at a time, the newest first. */
export function usePaymentList(
  groupId: string,
  { query, status, userId, sort }: PaymentFilters,
) {
  const order = paymentSorts[sort]
  const queryKey = [
    'groups',
    groupId,
    'settlements',
    'list',
    { query, status, userId, order },
  ]
  return usePagedList({
    queryKey,
    load: (page, signal) =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/settlements', {
          signal,
          params: {
            path: { groupId },
            query: {
              page,
              size: 10,
              ...(query && { q: query }),
              ...(status && { status: [status as Settlement['status']] }),
              ...(userId && { userId }),
              ...(order && { sort: [order] }),
            },
          },
        }),
      ),
  })
}

/** What each member paid, their part and what was paid back. */
export function useTotals(groupId: string) {
  return useQuery({
    queryKey: ['groups', groupId, 'balances', 'totals'],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/balances/totals', {
          params: { path: { groupId } },
        }),
      ),
  })
}

/** All pages of them: a missing one could be paid twice. */
async function readPayments(
  groupId: string,
  status: Settlement['status'][],
): Promise<Settlement[]> {
  const read = (page: number) =>
    unwrap(
      api.GET('/api/v1/groups/{groupId}/settlements', {
        params: {
          path: { groupId },
          query: { status, page, size: 100 },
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
