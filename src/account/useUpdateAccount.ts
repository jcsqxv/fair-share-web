import { useMutation, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'

/** Changes only the fields it's given. */
export function useUpdateAccount(onDone?: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (changes: components['schemas']['UpdateAccountRequest']) =>
      unwrap(api.PATCH('/api/v1/account', { body: changes })),
    onSuccess: (account, { displayName }) => {
      queryClient.setQueryData(['account'], account)
      onDone?.()
      // Groups have everyone's name in them.
      if (displayName) {
        void queryClient.invalidateQueries({ queryKey: ['groups'] })
      }
    },
    // Two answers can arrive in the wrong order.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ['account'], exact: true }),
  })
}
