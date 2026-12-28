import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import { queryClient } from './queryClient'

/**
 * Around the pages that ask the API for something. The sign-in screen has no
 * use for it, so it loads without.
 */
export function Queries({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}
