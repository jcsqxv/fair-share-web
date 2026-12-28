import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { AuthProvider } from 'react-oidc-context'
import {
  createMemoryRouter,
  RouterProvider,
  type RouteObject,
} from 'react-router'
import { expect } from 'vitest'

import { queryClient } from '@/app/queryClient'
import { routes } from '@/app/routes'
import { userManager } from '@/auth/session'
import { account } from './data'
import { mockGet } from './mockApi'
import { testUser } from './user'

/**
 * Fetches every page's code, which the test tools take a while over, so that
 * pages open as they do once it is there.
 */
const loadPages = (all: RouteObject[]): Promise<unknown> =>
  Promise.all(
    all.flatMap((route) => [
      typeof route.lazy === 'function' && route.lazy(),
      route.children && loadPages(route.children),
    ]),
  )

/**
 * Opens the whole app at `path`, signed in as `account`. `before` can answer
 * something else for the account.
 */
export async function openApp(path: string, before?: () => void) {
  queryClient.clear()
  await userManager.storeUser(testUser('token'))
  mockGet('/api/v1/account', account)
  before?.()
  await loadPages(routes)
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <AuthProvider userManager={userManager}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </AuthProvider>,
  )
  await waitFor(() => expect(router.state.initialized).toBe(true))
  // Reading the stored session takes a moment, even when it's there.
  await waitFor(() =>
    expect(screen.queryByText('Opening FairShare…')).not.toBeInTheDocument(),
  )
  return router
}
