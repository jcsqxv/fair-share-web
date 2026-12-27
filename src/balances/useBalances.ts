import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'
import { keepFirstPage } from '@/lists/keepFirstPage'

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
    queryFn: () => readPayments(groupId, notCancelled, userId),
  })
}

const notCancelled: Settlement['status'][] = [
  'PENDING',
  'CONFIRMED',
  'DISPUTED',
]

/** The same for everyone in the group. */
export function useAllPayments(groupId: string) {
  return useQuery({
    queryKey: ['groups', groupId, 'settlements', 'all'],
    queryFn: () => readPayments(groupId, notCancelled),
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
  const queryClient = useQueryClient()
  const order = paymentSorts[sort]
  const queryKey = [
    'groups',
    groupId,
    'settlements',
    'list',
    { query, status, userId, order },
  ]
  const list = useInfiniteQuery({
    queryKey,
    // The signal ends a search that another one overtakes.
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/settlements', {
          signal,
          params: {
            path: { groupId },
            query: {
              page: pageParam,
              size: 10,
              ...(query && { q: query }),
              ...(status && { status: [status as Settlement['status']] }),
              ...(userId && { userId }),
              ...(order && { sort: [order] }),
            },
          },
        }),
      ),
    // The list stays while a change of filter loads.
    placeholderData: keepPreviousData,
    initialPageParam: 0,
    getNextPageParam: ({ page }) =>
      page.number + 1 < page.totalPages ? page.number + 1 : undefined,
    select: ({ pages }) => ({
      total: pages.at(-1)?.page.totalElements ?? 0,
      // One recorded between two pages moves the rest, so one comes twice.
      payments: [
        ...new Map(
          pages.flatMap(({ content }) => content.map((one) => [one.id, one])),
        ).values(),
      ],
    }),
  })
  return { ...list, showLess: () => keepFirstPage(queryClient, queryKey) }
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
