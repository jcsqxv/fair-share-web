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

it.each([
  [
    'cancelled',
    new ErrorResponse({ error: 'access_denied' }),
    'You didn’t finish signing in.',
  ],
  [
    'opened in another browser',
    new Error('No matching state found in storage'),
    'That sign-in has expired or was already used.',
  ],
  [
    'used twice',
    new ErrorResponse({ error: 'invalid_grant' }),
    'That sign-in has expired or was already used.',
  ],
  [
    'cut off',
    new TypeError('Failed to fetch'),
    'Couldn’t reach the sign-in page.',
  ],
  [
    'broken in some other way',
    new Error('iss mismatch'),
    'Something went wrong while signing in.',
  ],
])('explains a sign-in that was %s', async (_, error, text) => {
  vi.spyOn(userManager, 'signinCallback').mockRejectedValue(error)
  open('/auth/callback?code=c&state=x')
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(text)
  expect(alert).not.toHaveTextContent(error.message)
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
})

it('explains when Keycloak cannot be reached', async () => {
  vi.spyOn(userManager, 'signinRedirect').mockRejectedValue(
    new TypeError('Failed to fetch'),
  )
  open('/')
  await click('Sign in')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t reach the sign-in page.',
  )
})

it('mentions the invite only to someone who opened one', async () => {
  const leave = open('/join/abc')
  expect(
    await screen.findByRole('heading', {
      name: 'You’ve been invited to a group',
    }),
  ).toBeInTheDocument()
  leave()

  open('/groups/1')
  expect(
    await screen.findByRole('heading', {
      name: 'Share costs. Settle up fairly.',
    }),
  ).toBeInTheDocument()
})

it('opens the registration form, and comes back to the invite', async () => {
  const signIn = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue()
  open('/join/abc')
  await click('Create account')
  expect(signIn).toHaveBeenCalledWith({
    state: { returnTo: '/join/abc' },
    prompt: 'create',
  })
})
