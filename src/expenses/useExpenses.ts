import { useQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import { usePagedList } from '@/lists/usePagedList'
import { daysOf, sorts, type Filters } from './filters'

/** The expenses of a group that match, a page at a time. */
export function useExpenses(groupId: string, filters: Filters) {
  const { query: q, payer, category, deleted, sort } = filters
  const { from, to } = daysOf(filters)
  const queryKey = [
    'groups',
    groupId,
    'expenses',
    'list',
    { q, payer, category, from, to, deleted, sort },
  ]
  return usePagedList({
    queryKey,
    load: (page, signal) =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/expenses', {
          signal,
          params: {
            path: { groupId },
            query: {
              q,
              page,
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
