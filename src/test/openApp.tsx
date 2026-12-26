import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { AuthProvider } from 'react-oidc-context'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { queryClient } from '@/app/queryClient'
import { routes } from '@/app/routes'
import { userManager } from '@/auth/session'
import { account } from './data'
import { server } from './server'
import { testUser } from './user'

/** Opens the whole app at `path`, signed in as `account`. */
export async function openApp(path: string) {
  queryClient.clear()
  await userManager.storeUser(testUser('token'))
  server.use(
    http.get('http://api.test/api/v1/account', () =>
      HttpResponse.json(account),
    ),
  )
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <AuthProvider userManager={userManager}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </AuthProvider>,
  )
  return router
}
