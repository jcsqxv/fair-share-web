import { useInfiniteQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'

/** The expenses of a group, newest first, a page at a time. */
export function useExpenses(groupId: string) {
  return useInfiniteQuery({
    queryKey: ['groups', groupId, 'expenses'],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/expenses', {
          params: { path: { groupId }, query: { page: pageParam } },
        }),
      ),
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
