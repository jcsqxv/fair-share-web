import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'

export type InviteLink = components['schemas']['GroupInviteEntryDTO']
export type Duration = InviteLink['duration']

const linksKey = (groupId: string) => ['groups', groupId, 'invites']

/** A group's working links, at most one for each duration. Admins only. */
export function useInviteLinks(groupId: string) {
  return useQuery({
    queryKey: linksKey(groupId),
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/invites', {
          params: { path: { groupId } },
        }),
      ),
    select: ({ links }) => links.filter((link) => link.effectivelyActive),
  })
}

/** `onDone` runs before the links reload, which can take a row away. */
export function useMakeLink(groupId: string, onDone: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (duration: Duration) =>
      unwrap(
        api.POST('/api/v1/groups/{groupId}/invites/activate', {
          params: { path: { groupId } },
          body: { duration },
        }),
      ),
    onSuccess: onDone,
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: linksKey(groupId) }),
  })
}

export function useTurnOffLink(groupId: string, onDone: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (duration: Duration) =>
      unwrap(
        api.POST('/api/v1/groups/{groupId}/invites/deactivate', {
          params: { path: { groupId } },
          body: { duration },
        }),
      ),
    onSuccess: onDone,
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: linksKey(groupId) }),
  })
}
