import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'
import { usePagedList } from '@/lists/usePagedList'

export type Activity = components['schemas']['AuditLogDTO']

type Filters = {
  query: string
  type: string
  actorId: string
  isOldestFirst: boolean
}

/** What happened in a group, a page at a time. The API refuses non-admins. */
export function useActivity(
  groupId: string,
  { query, type, actorId, isOldestFirst }: Filters,
) {
  return usePagedList({
    queryKey: [
      'groups',
      groupId,
      'activity',
      { query, type, actorId, isOldestFirst },
    ],
    // Almost everything the app does adds to it.
    staleTime: 0,
    load: (page, signal) =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/audit-logs', {
          signal,
          params: {
            path: { groupId },
            query: {
              page,
              ...(query && { q: query }),
              ...(type && { resourceType: type as Activity['resourceType'] }),
              ...(actorId && { actorId }),
              ...(isOldestFirst && { sort: ['timestamp,asc'] }),
            },
          },
        }),
      ),
  })
}
