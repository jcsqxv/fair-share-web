import { QueryClient } from '@tanstack/react-query'

import { ApiError } from '@/api/errors'
import { userManager } from '@/auth/session'
import { loadAfreshOnlyAfter } from './lazyPages'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Asking again won't change a 4xx, and would use up the rate limit.
      retry: (failures, error) =>
        failures < 2 && !(error instanceof ApiError && error.status < 500),
    },
  },
})

// One person's data must not stay in memory for the next.
userManager.events.addUserUnloaded(() => queryClient.clear())

// Such as photos still on their way, which loading again would lose.
loadAfreshOnlyAfter(
  () =>
    new Promise((resolve) => {
      if (!queryClient.isMutating()) return resolve()
      const unsubscribe = queryClient.getMutationCache().subscribe(() => {
        if (queryClient.isMutating()) return
        unsubscribe()
        resolve()
      })
    }),
)
