import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { shapesInGroup } from '@/account/shapes'
import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'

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

type Member = components['schemas']['GroupMemberDTO']

/** Shows the person's phone number to a group, or hides it again. */
export function useShowPhone(groupId: string, you: string) {
  const queryClient = useQueryClient()
  const queryKey = ['groups', groupId, 'members']
  return useMutation({
    mutationFn: (shown: boolean) =>
      unwrap(
        api.PUT('/api/v1/groups/{groupId}/members/me/phone-number', {
          params: { path: { groupId } },
          body: { shown },
        }),
      ),
    onSuccess: async (_, shown) => {
      // One on its way could still have the choice from before.
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData<Member[]>(queryKey, (members) =>
        members?.map((one) =>
          one.userId === you ? { ...one, phoneNumberShown: shown } : one,
        ),
      )
    },
    // The account lists the groups, and after a failure may have no number.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: ['account'], exact: true }),
      ]),
  })
}
