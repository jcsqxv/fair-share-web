import { useQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'

export function useAccount() {
  return useQuery({
    queryKey: ['account'],
    queryFn: () => unwrap(api.GET('/api/v1/account')),
  })
}
