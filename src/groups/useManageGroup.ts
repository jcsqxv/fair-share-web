import { useMutation, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'
import { toDoKey } from './useToDo'

type Role = components['schemas']['GroupMemberDTO']['role']

/**
 * Reloads what a change to a group's people or settings affects. After a
 * failure too, as another admin may have changed something first.
 */
export function useReloadGroups() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['groups'] }),
      queryClient.invalidateQueries({ queryKey: toDoKey }),
    ])
}

/** `onDone` runs before the reload, which can take the person's row away. */
export function useChangeRole(
  groupId: string,
  userId: string,
  onDone: (role: Role) => void,
) {
  return useMutation({
    mutationFn: (role: Role) =>
      unwrap(
        api.PATCH('/api/v1/groups/{groupId}/members/{targetUserId}/role', {
          params: { path: { groupId, targetUserId: userId } },
          body: { role },
        }),
      ),
    onSuccess: (_, role) => onDone(role),
    onSettled: useReloadGroups(),
  })
}

export function useRemoveMember(
  groupId: string,
  userId: string,
  onDone: () => void,
) {
  return useMutation({
    mutationFn: () =>
      unwrap(
        api.DELETE('/api/v1/groups/{groupId}/members/{targetUserId}', {
          params: { path: { groupId, targetUserId: userId } },
        }),
      ),
    onSuccess: onDone,
    onSettled: useReloadGroups(),
  })
}

export function useApproveFirst(groupId: string) {
  return useMutation({
    mutationFn: (joinApprovalRequired: boolean) =>
      unwrap(
        api.PATCH('/api/v1/groups/{groupId}', {
          params: { path: { groupId } },
          body: { joinApprovalRequired },
        }),
      ),
    onSettled: useReloadGroups(),
  })
}
