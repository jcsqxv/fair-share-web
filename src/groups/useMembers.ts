import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import { shapesInGroup } from '@/account/shapes'
import { api, unwrap } from '@/api/client'

/** Everyone who is or was in a group, and the shape each has there. */
export function useMembers(groupId: string) {
  const members = useQuery({
    queryKey: ['groups', groupId, 'members'],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/members', {
          params: { path: { groupId } },
        }),
      ),
  })
  const shapes = useMemo(
    () => shapesInGroup(members.data ?? []),
    [members.data],
  )
  return { members, shapes }
}
