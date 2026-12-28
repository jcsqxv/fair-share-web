import type { QueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'

/** The currency the API gives a new account. */
export const STARTING_CURRENCY = 'USD'

/**
 * Makes the currency of someone's first group their own, unless theirs was
 * changed meanwhile. The group is made by then, so a failure isn't mentioned.
 */
export async function saveFirstCurrency(
  queryClient: QueryClient,
  currency: string,
) {
  if (currency === STARTING_CURRENCY) return
  try {
    const account = await queryClient.fetchQuery({
      queryKey: ['account'],
      queryFn: () => unwrap(api.GET('/api/v1/account')),
      staleTime: 0,
    })
    if (account.defaultCurrency !== STARTING_CURRENCY) return
    const changed = await unwrap(
      api.PATCH('/api/v1/account', { body: { defaultCurrency: currency } }),
    )
    queryClient.setQueryData(['account'], changed)
  } catch {
    // They can change it in their profile.
  }
}
