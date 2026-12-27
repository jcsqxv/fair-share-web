import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import { sorts, type Filters } from './filters'

/** The expenses of a group that match, a page at a time. */
export function useExpenses(groupId: string, filters: Filters) {
  const { payer, category, from, to, deleted, sort } = filters
  return useInfiniteQuery({
    queryKey: ['groups', groupId, 'expenses', 'list', filters],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/expenses', {
          params: {
            path: { groupId },
            query: {
              page: pageParam,
              sort: [sorts[sort].query],
              payerId: payer,
              category,
              fromDate: from,
              toDate: to,
              includeDeleted: deleted,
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
      // An expense added between two pages moves the rest, so one comes twice.
      expenses: [
        ...new Map(
          pages.flatMap(({ content }) =>
            content.map((expense) => [expense.id, expense]),
          ),
        ).values(),
      ],
    }),
  })
}

/** The categories a group's expenses use, each once whatever its case. */
export function useCategories(groupId: string) {
  return useQuery({
    queryKey: ['groups', groupId, 'expenses', 'categories'],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/expenses/categories', {
          params: { path: { groupId } },
        }),
      ),
  })
}
