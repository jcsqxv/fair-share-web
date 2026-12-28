import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { ErrorResponse } from 'oidc-client-ts'
import { afterEach, expect, it, vi } from 'vitest'

import { api, unwrap } from '@/api/client'
import { account, invite } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { openApp } from '@/test/openApp'
import { server } from '@/test/server'
import { testUser } from '@/test/user'
import { userManager } from './session'
import { isSigningOut, signOut } from './signOut'

afterEach(() => vi.restoreAllMocks())

const ask = () =>
  act(() => unwrap(api.GET('/api/v1/account')).catch(() => null))

const ended = () =>
  screen.findByRole('heading', { name: 'You were signed out' })

const signInSpy = () =>
  vi.spyOn(userManager, 'signinRedirect').mockResolvedValue()

it.each(['/join/abc?x=1#y', '/groups/new', '/notifications'])(
  'says why on %s, and signs in back to there',
  async (path) => {
    const signIn = signInSpy()
    mockGet('/api/v1/invites/{code}', invite)
    await openApp(path)
    mockGetError('/api/v1/account', errors.unauthorized)
    await ask()
    await ended()
    expect(screen.getByText('Sign in again to carry on.')).toBeInTheDocument()
    expect(signIn).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(signIn).toHaveBeenCalledExactlyOnceWith({
      state: { returnTo: path },
    })
  },
)

it('does the same for several refusals at once', async () => {
  const signIn = signInSpy()
  await openApp('/groups/new')
  mockGetError('/api/v1/account', errors.unauthorized)
  await act(() =>
    Promise.allSettled([1, 2, 3].map(() => unwrap(api.GET('/api/v1/account')))),
  )
  await ended()
  expect(signIn).not.toHaveBeenCalled()
})

it('says it again when the API refuses the new token too', async () => {
  const signIn = signInSpy()
  await openApp('/groups/new', () =>
    mockGetError('/api/v1/account', errors.unauthorized),
  )
  await ended()
  await act(async () => {
    const user = testUser('new')
    await userManager.storeUser(user)
    await userManager.events.load(user)
  })
  await ended()
  expect(signIn).not.toHaveBeenCalled()
})

it('says it after a renewal that Keycloak refused', async () => {
  const signIn = signInSpy()
  await openApp('/groups/new')
  vi.spyOn(userManager, 'signinSilent').mockRejectedValue(
    new ErrorResponse({ error: 'invalid_grant' }),
  )
  await userManager.storeUser(testUser('old', -10))
  await ask()
  await ended()
  expect(signIn).not.toHaveBeenCalled()
})

it.each([
  new TypeError('Failed to fetch'),
  new Error('Service Unavailable (503)'),
  new ErrorResponse({ error: 'temporarily_unavailable' }),
])('stays signed in when renewing fails with %s', async (failure) => {
  await openApp('/groups/new')
  vi.spyOn(userManager, 'signinSilent').mockRejectedValue(failure)
  await userManager.storeUser(testUser('old', -10))
  const sent = vi.fn()
  server.use(
    http.get('http://api.test/api/v1/account', () => {
      sent()
      return HttpResponse.json(account)
    }),
  )
  await expect(unwrap(api.GET('/api/v1/account'))).rejects.toBe(failure)
  expect(sent).not.toHaveBeenCalled()
  expect(await userManager.getUser()).not.toBeNull()
  expect(screen.queryByText('You were signed out')).not.toBeInTheDocument()
})

it('keeps the words of signing out on purpose', async () => {
  vi.spyOn(userManager, 'signoutRedirect').mockImplementation(async () => {
    mockGetError('/api/v1/account', errors.unauthorized)
    await unwrap(api.GET('/api/v1/account')).catch(() => null)
  })
  await openApp('/account')
  await screen.findByRole('heading', { name: 'Your account' })
  await act(() => signOut('signed-out'))
  expect(
    await screen.findByRole('heading', { name: 'You’re signed out' }),
  ).toBeInTheDocument()
})

it('says nothing when the refused request had no token', async () => {
  await openApp('/groups/new')
  await act(() => userManager.removeUser())
  mockGetError('/api/v1/account', errors.unauthorized)
  await ask()
  expect(
    await screen.findByRole('heading', { name: 'Share costs. End up square.' }),
  ).toBeInTheDocument()
})

it('forgets why the last session ended at a sign-in, not at a stored one', async () => {
  sessionStorage.setItem('signedOut', 'expired')
  await openApp('/groups/new')
  await screen.findByRole('textbox', { name: 'Group name' })
  expect(isSigningOut()).toBe(true)
  await act(() => userManager.events.load(testUser('new')))
  expect(isSigningOut()).toBe(false)
})
