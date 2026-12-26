import { useQuery } from '@tanstack/react-query'

import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'

/**
 * A group, and what the signed-in person can do in it. Both are false until
 * the answers arrive, so nothing shows that then has to be taken away.
 */
export function useGroup(id: string) {
  const account = useAccount()
  const group = useQuery({
    queryKey: ['groups', id, 'detail'],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}', {
          params: { path: { groupId: id } },
        }),
      ),
  })

  return {
    group,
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
