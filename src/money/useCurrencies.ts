import { useQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'

export function useCurrencies() {
  return useQuery({
    queryKey: ['currencies'],
    queryFn: () => unwrap(api.GET('/api/v1/currencies/supported')),
    // The list hardly ever changes.
    staleTime: Infinity,
  })
}
