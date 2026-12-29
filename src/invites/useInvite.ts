import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'

import { api, unwrap } from '@/api/client'
import { ApiError } from '@/api/errors'
import { useTell } from '@/app/messages'
import { joinRequestsKey } from './useJoinRequests'

/** Whether there was no room, in the group or for one more group. */
export const isLimit = ({ code }: ApiError) =>
  code === 'GROUP_FULL' || code === 'GROUP_LIMIT_REACHED'

const inviteKey = (code: string) => ['invites', code]

/** Which group a link is for. Looking doesn't use the link. */
export function useInvite(code: string) {
  return useQuery({
    queryKey: inviteKey(code),
    queryFn: () =>
      unwrap(api.GET('/api/v1/invites/{code}', { params: { path: { code } } })),
  })
}

/** Joins the group and opens it, or asks to join and goes to the request. */
export function useJoin(code: string) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const tell = useTell()
  return useMutation({
    mutationFn: () =>
      unwrap(api.POST('/api/v1/groups/join', { body: { code } })),
    onSuccess: async (answer) => {
      if ('groupName' in answer) {
        await queryClient.invalidateQueries({ queryKey: joinRequestsKey })
        tell(`Asked to join ${answer.groupName}`)
        return navigate('/', {
          replace: true,
          state: { openRequest: answer.id },
        })
      }
      void queryClient.invalidateQueries({ queryKey: ['groups'] })
      return navigate(`/groups/${answer.id}`, { replace: true })
    },
    onError: (error) => {
      // Already a member, perhaps since a moment ago: the link then says which
      // group it is.
      if (
        error instanceof ApiError &&
        error.status === 409 &&
        !isLimit(error)
      ) {
        return queryClient.invalidateQueries({ queryKey: inviteKey(code) })
      }
    },
  })
}
