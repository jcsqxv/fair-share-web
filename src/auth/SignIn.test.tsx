import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ErrorResponse } from 'oidc-client-ts'
import { AuthProvider } from 'react-oidc-context'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'

import { queryClient } from '@/app/queryClient'
import { routes } from '@/app/routes'
import { mockGet } from '@/test/mockApi'
import { account } from '@/test/data'
import { testUser } from '@/test/user'
import { endSession, returnPath, userManager } from './session'
import { rememberDestination } from './destination'
import { rememberSessionCheck, skipSessionCheck } from './sessionCheck'

afterEach(() => {
  vi.restoreAllMocks()
  window.history.replaceState(null, '', '/')
})

/** Opens the app in a tab that already knows nobody is signed in. */
function open(path: string) {
  skipSessionCheck()
  return openNewTab(path)
}

function openNewTab(path: string) {
  // The sign-in library reads the browser's address, not the router's.
  window.history.replaceState(null, '', path)
  const router = createBrowserRouter(routes)
  const { unmount } = render(
    <AuthProvider
      userManager={userManager}
      onSigninCallback={(user) =>
        void router.navigate(returnPath(user?.state), { replace: true })
      }
    >
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </AuthProvider>,
  )
  return unmount
}

const click = async (name: string) =>
  // The landing page has a second one at its end.
  userEvent.click((await screen.findAllByRole('button', { name }))[0]!)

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
  // Asking Keycloak didn't help.
  rememberSessionCheck(true)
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
      name: 'Share costs. End up square.',
    }),
  ).toBeInTheDocument()
})

it('shows the landing page to nobody who opened an invite', async () => {
  open('/join/abc')
  await screen.findByRole('heading', { name: 'You’ve been invited to a group' })
  expect(screen.queryByText('Make a group')).not.toBeInTheDocument()
  expect(screen.getAllByRole('button')).toHaveLength(2)
})

it('goes back up to a problem from the last button', async () => {
  vi.spyOn(userManager, 'signinRedirect').mockRejectedValue(
    new TypeError('Failed to fetch'),
  )
  const scroll = vi.spyOn(window, 'scrollTo')
  open('/')
  const buttons = await screen.findAllByRole('button', {
    name: 'Create account',
  })
  await userEvent.click(buttons.at(-1)!)
  const alert = await screen.findByRole('alert')
  expect(scroll).toHaveBeenCalledWith({ top: 0 })
  expect(
    alert.compareDocumentPosition(screen.getByRole('heading', { level: 1 })),
  ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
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

const noSession = new ErrorResponse({ error: 'login_required' })
const never = () => new Promise<never>(() => undefined)
const heading = { name: 'Share costs. End up square.' }

it('asks Keycloak once, without a form, whether the person is signed in', async () => {
  const signIn = vi
    .spyOn(userManager, 'signinRedirect')
    .mockImplementation(never)
  const leave = openNewTab('/groups/1')
  await waitFor(() =>
    expect(signIn).toHaveBeenCalledExactlyOnceWith({
      state: { returnTo: '/groups/1' },
      prompt: 'none',
      redirectMethod: 'replace',
    }),
  )
  expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Opening FairShare…')
  leave()

  vi.spyOn(userManager, 'signinCallback').mockRejectedValue(noSession)
  openNewTab('/auth/callback?error=login_required&state=x')
  expect(await screen.findByRole('heading', heading)).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(signIn).toHaveBeenCalledTimes(1)
})

it.each([
  [
    'another tab finished it',
    new ErrorResponse({ error: 'temporarily_unavailable' }),
  ],
  ['another tab used it', new Error('No matching state found in storage')],
])('asks again after a sign-in failed because %s', async (_, error) => {
  const signIn = vi
    .spyOn(userManager, 'signinRedirect')
    .mockImplementation(never)
  vi.spyOn(userManager, 'signinCallback').mockRejectedValue(error)
  rememberDestination('/join/abc')
  const leave = open('/auth/callback?error=e&state=x')
  await waitFor(() =>
    expect(signIn).toHaveBeenCalledExactlyOnceWith({
      state: { returnTo: '/join/abc' },
      prompt: 'none',
      redirectMethod: 'replace',
    }),
  )
  leave()

  // Failing the same way again must not go round in circles.
  open('/auth/callback?error=e&state=x')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'That sign-in has expired or was already used.',
  )
  expect(signIn).toHaveBeenCalledTimes(1)
})

it('does not ask Keycloak after the API refused the token', async () => {
  const signIn = vi
    .spyOn(userManager, 'signinRedirect')
    .mockImplementation(never)
  await userManager.storeUser(testUser('token'))
  mockGet('/api/v1/account', account)
  openNewTab('/account')
  await screen.findByRole('heading', { name: 'Your account' })
  await act(endSession)
  expect(await screen.findByRole('heading', heading)).toBeInTheDocument()
  expect(signIn).not.toHaveBeenCalled()
})

it('stays on the screen, busy, until Keycloak’s form opens', async () => {
  const signIn = vi
    .spyOn(userManager, 'signinRedirect')
    .mockImplementation(never)
  open('/')
  await click('Create account')
  expect(screen.getByRole('heading', heading)).toBeInTheDocument()
  const button = screen.getByRole('button', { name: 'Opening…' })
  // The landing page's arrows also are buttons, which only scroll it.
  const forms = { name: /^(Sign in|Create account|Opening…)$/ }
  for (const one of screen.getAllByRole('button', forms))
    expect(one).toBeDisabled()
  await userEvent.click(button)
  await click('Sign in')
  expect(signIn).toHaveBeenCalledTimes(1)
})

it('ends where the person was going, and never at Home first', async () => {
  const user = Object.assign(testUser('token'), {
    state: { returnTo: '/account' },
  })
  vi.spyOn(userManager, 'signinCallback').mockImplementation(async () => {
    await userManager.storeUser(user)
    await userManager.events.load(user)
    return user
  })
  mockGet('/api/v1/account', account)
  open('/auth/callback?code=c&state=x')
  expect(
    await screen.findByRole('heading', { name: 'Your account' }),
  ).toBeInTheDocument()
})

it('asks again for a new sign-up in a tab where an earlier one failed', async () => {
  const signIn = vi
    .spyOn(userManager, 'signinRedirect')
    .mockImplementation(never)
  vi.spyOn(userManager, 'signinCallback').mockRejectedValue(
    new ErrorResponse({ error: 'temporarily_unavailable' }),
  )
  rememberSessionCheck(true)
  const leave = open('/auth/callback?error=e&state=x')
  await click('Create account')
  leave()

  openNewTab('/auth/callback?error=e&state=y')
  await waitFor(() =>
    expect(signIn).toHaveBeenLastCalledWith(
      expect.objectContaining({ prompt: 'none' }),
    ),
  )
})
