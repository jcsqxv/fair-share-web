import { useMutation, useQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'
import { useGroup } from '@/groups/useGroup'
import { useReloadGroups } from '@/groups/useManageGroup'

export type JoinRequest = components['schemas']['JoinRequestDTO']

/** Who is waiting to be let into a group. Only its admins can ask. */
export function useRequestsToJoin(groupId: string) {
  const { isAdmin } = useGroup(groupId)
  return useQuery({
    queryKey: ['groups', groupId, 'join-requests'],
    enabled: isAdmin,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/join-requests', {
          params: { path: { groupId } },
        }),
      ),
  })
}

export type Answer = { request: JoinRequest; letIn: boolean }

/** The callbacks run before the reload, which takes the request away. */
export function useAnswerRequest(
  groupId: string,
  onDone: (answer: Answer) => void,
  onFailed: (answer: Answer, error: Error) => void,
) {
  return useMutation({
    mutationFn: ({ request, letIn }: Answer) => {
      const params = { path: { groupId, requestId: request.id } }
      return unwrap(
        letIn
          ? api.POST(
              '/api/v1/groups/{groupId}/join-requests/{requestId}/approve',
              { params },
            )
          : api.POST(
              '/api/v1/groups/{groupId}/join-requests/{requestId}/reject',
              // It may be sent just as the page closes.
              { params, keepalive: true },
            ),
      )
    },
    onSuccess: (_, answer) => onDone(answer),
    onError: (error, answer) => onFailed(answer, error),
    onSettled: useReloadGroups(),
  })
}
