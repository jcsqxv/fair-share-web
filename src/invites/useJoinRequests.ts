import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'

export const joinRequestsKey = ['account', 'join-requests']

/** The person's own requests to join a group, whatever their status. */
export function useJoinRequests() {
  return useQuery({
    queryKey: joinRequestsKey,
    queryFn: () => unwrap(api.GET('/api/v1/account/join-requests')),
  })
}

export function useWithdrawJoinRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (requestId: string) =>
      unwrap(
        api.POST('/api/v1/account/join-requests/{requestId}/cancel', {
          params: { path: { requestId } },
        }),
      ),
    // After a failure too: an admin may have let the person in meanwhile.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: joinRequestsKey,
        }),
        queryClient.invalidateQueries({ queryKey: ['groups', 'list'] }),
      ]),
  })
}
