import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { AuthProvider } from 'react-oidc-context'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { expect } from 'vitest'

import { queryClient } from '@/app/queryClient'
import { routes } from '@/app/routes'
import { userManager } from '@/auth/session'
import { account } from './data'
import { mockGet } from './mockApi'
import { testUser } from './user'

/**
 * Opens the whole app at `path`, signed in as `account`. `before` can answer
 * something else for the account.
 */
export async function openApp(path: string, before?: () => void) {
  queryClient.clear()
  await userManager.storeUser(testUser('token'))
  mockGet('/api/v1/account', account)
  before?.()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <AuthProvider userManager={userManager}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </AuthProvider>,
  )
  // Reading the stored session takes a moment, even when it's there.
  await waitFor(() =>
    expect(screen.queryByText('Opening FairShare…')).not.toBeInTheDocument(),
  )
  return router
}
