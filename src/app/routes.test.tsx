import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { AuthProvider } from 'react-oidc-context'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { userManager } from '@/auth/session'
import { server } from '@/test/server'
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
    ['/join/abc', 'Join a group'],
    ['/groups/1', 'Group'],
    ['/groups/1/balances', 'Balances'],
    ['/groups/1/expenses/2', 'Expense'],
    ['/groups/1/settlements/2', 'Settlement'],
    ['/groups/1/recurring-expenses/2', 'Recurring expense'],
    ['/groups/1/join-requests', 'Join requests'],
  ])('serves %s, which the API links to', async (path, title) => {
    await userManager.storeUser(testUser('token'))
    server.use(
      http.get('http://api.test/api/v1/account', () =>
        HttpResponse.json({ displayName: 'Ama' }),
      ),
    )
    open(path)
    expect(
      await screen.findByRole('heading', { name: title }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('navigation', { name: 'You are here' }),
    ).toBeInTheDocument()
  })

  it('serves /unsubscribe without signing in', async () => {
    open('/unsubscribe?token=abc')
    expect(
      await screen.findByRole('heading', { name: 'Unsubscribe' }),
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
