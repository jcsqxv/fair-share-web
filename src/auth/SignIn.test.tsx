import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ErrorResponse } from 'oidc-client-ts'
import { AuthProvider } from 'react-oidc-context'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'

import { queryClient } from '@/app/queryClient'
import { routes } from '@/app/routes'
import { userManager } from './session'

afterEach(() => {
  vi.restoreAllMocks()
  window.history.replaceState(null, '', '/')
})

function open(path: string) {
  // The sign-in library reads the browser's address, not the router's.
  window.history.replaceState(null, '', path)
  const { unmount } = render(
    <AuthProvider userManager={userManager}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider
          router={createMemoryRouter(routes, { initialEntries: [path] })}
        />
      </QueryClientProvider>
    </AuthProvider>,
  )
  return unmount
}

const click = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name }))

it('still goes to the invite when the second try follows a failed one', async () => {
  const signIn = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue()
  const leave = open('/join/abc')
  await click('Sign in')
  leave()

  vi.spyOn(userManager, 'signinCallback').mockRejectedValue(
    new ErrorResponse({ error: 'access_denied' }),
  )
  open('/auth/callback?error=access_denied&state=x')
  await click('Sign in')
  expect(signIn).toHaveBeenLastCalledWith({ state: { returnTo: '/join/abc' } })
})
