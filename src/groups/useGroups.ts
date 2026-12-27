import { useQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'

type Group = components['schemas']['GroupSummaryDTO']

const MOST = 100

/** All of the person's groups, most recently active first. */
export function useGroups() {
  return useQuery({
    queryKey: ['groups', 'list'],
    queryFn: async () => {
      // A group that becomes active between two pages moves, and comes twice.
      const all = new Map<string, Group>()
      // Home puts them in an order of its own, so it needs every page.
      for (let page = 0, pages = 1; page < pages; page++) {
        const answer = await unwrap(
          api.GET('/api/v1/groups', {
            params: { query: { page, size: MOST } },
          }),
        )
        for (const group of answer.content) {
          if (!all.has(group.id)) all.set(group.id, group)
        }
        pages = answer.page.totalPages
      }
      return [...all.values()]
    },
  })
}
