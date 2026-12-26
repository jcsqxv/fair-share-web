import { useInfiniteQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'

/** The person's groups, most recently active first, a page at a time. */
export function useGroups() {
  return useInfiniteQuery({
    queryKey: ['groups', 'list'],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/api/v1/groups', { params: { query: { page: pageParam } } }),
      ),
    initialPageParam: 0,
    getNextPageParam: ({ page }) =>
      page.number + 1 < page.totalPages ? page.number + 1 : undefined,
    select: ({ pages }) => {
      // A group that becomes active between two pages moves, and comes twice.
      const byId = new Map(
        pages.flatMap(({ content }) =>
          content.map((group) => [group.id, group]),
        ),
      )
      return [...byId.values()]
    },
  })
}
