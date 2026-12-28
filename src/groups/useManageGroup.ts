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

type Changes = components['schemas']['UpdateGroupRequest']

/** Changes only the fields it's given. */
export function useUpdateGroup(groupId: string, onDone?: () => void) {
  return useMutation({
    mutationFn: (changes: Changes) =>
      unwrap(
        api.PATCH('/api/v1/groups/{groupId}', {
          params: { path: { groupId } },
          body: changes,
        }),
      ),
    onSuccess: onDone,
    onSettled: useReloadGroups(),
  })
}

/** Archives a group, or reopens it when given false. */
export function setArchived(groupId: string, archived: boolean) {
  const params = { path: { groupId } }
  return unwrap(
    archived
      ? api.POST('/api/v1/groups/{groupId}/archive', { params })
      : api.POST('/api/v1/groups/{groupId}/reactivate', { params }),
  )
}

/** The same, for a page. */
export function useArchive(
  groupId: string,
  onDone: (archived: boolean) => void,
) {
  return useMutation({
    mutationFn: (archived: boolean) => setArchived(groupId, archived),
    onSuccess: (_, archived) => onDone(archived),
    onSettled: useReloadGroups(),
  })
}
