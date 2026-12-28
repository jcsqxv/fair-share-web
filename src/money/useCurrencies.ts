import { useQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import { rememberDecimals } from './decimals'

export function useCurrencies() {
  return useQuery({
    queryKey: ['currencies'],
    queryFn: async () => {
      const currencies = await unwrap(api.GET('/api/v1/currencies/supported'))
      rememberDecimals(currencies)
      return currencies
    },
    // The list hardly ever changes.
    staleTime: Infinity,
  })
}
