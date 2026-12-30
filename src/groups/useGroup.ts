import { queryOptions, useQuery } from '@tanstack/react-query'

import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'
import { ApiError } from '@/api/errors'

/** A group, with everyone who is or was in it. */
export const groupOptions = (id: string) =>
  queryOptions({
    queryKey: ['groups', id, 'detail'],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}', {
          params: { path: { groupId: id } },
        }),
      ),
  })

/**
 * A group, and what the signed-in person can do in it. Both are false until
 * the answers arrive, so nothing shows that then has to be taken away.
 */
export function useGroup(id: string) {
  const account = useAccount()
  const group = useQuery(groupOptions(id))

  // A failed reload keeps the group on screen, unless the person was removed.
  const removed =
    group.error instanceof ApiError && group.error.code === 'ACCESS_DENIED'

  return {
    group,
    /** There is nothing to show, because it failed to load or isn't theirs. */
    isUnavailable: group.isLoadingError || removed,
    /** The API has no field for the person's own role. */
    isAdmin:
      group.data?.activeMembers.some(
        (member) =>
          member.userId === account.data?.id && member.role === 'ADMIN',
      ) ?? false,
    /** An archived group is read only. */
    canChange: group.data?.status === 'ACTIVE',
  }
}
