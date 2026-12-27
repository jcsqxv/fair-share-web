import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthProvider } from 'react-oidc-context'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { userManager } from '@/auth/session'
import { account, invite } from '@/test/data'
import { mockGet, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { testUser } from '@/test/user'
import { queryClient } from './queryClient'
import { routes } from './routes'

function open(path: string) {
  render(
    <AuthProvider userManager={userManager}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider
          router={createMemoryRouter(routes, { initialEntries: [path] })}
        />
      </QueryClientProvider>
    </AuthProvider>,
  )
}

afterEach(() => {
  queryClient.clear()
  vi.restoreAllMocks()
})

describe('routes', () => {
  it.each([
    ['/join/abc', 'Sunday football'],
    ['/groups/1', 'Flat 4B'],
    ['/groups/1/balances', 'Balances'],
    ['/groups/1/expenses/2', 'Groceries'],
    ['/groups/1/settlements/2', 'Did this arrive from Kofi?'],
    ['/groups/1/recurring-expenses/2', 'Rent'],
    ['/groups/1/join-requests', 'People'],
  ])('serves %s, which the API links to', async (path, title) => {
    await userManager.storeUser(testUser('token'))
    mockGet('/api/v1/account', account)
    mockGroup()
    mockGet('/api/v1/invites/{code}', invite)
    open(path)
    expect(
      await screen.findByRole('heading', { name: title }),
    ).toBeInTheDocument()
    expect(screen.getByRole('banner')).toBeInTheDocument()
  })

  it('serves /unsubscribe without signing in', async () => {
    mockPost('/api/v1/email/unsubscribe', { unsubscribed: 'ACTIVITY' })
    open('/unsubscribe?token=abc')
    expect(
      await screen.findByRole('heading', { name: 'You’re unsubscribed' }),
    ).toBeInTheDocument()
  })

  it('asks for sign-in and remembers where the person was going', async () => {
    const signIn = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue()
    open('/join/abc?x=1')
    await userEvent.click(
      await screen.findByRole('button', { name: 'Sign in' }),
    )
    expect(signIn).toHaveBeenCalledWith({
      state: { returnTo: '/join/abc?x=1' },
    })
  })
})
