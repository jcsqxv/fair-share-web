import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { expect, it, vi } from 'vitest'

import { userManager } from '@/auth/session'
import { openApp } from '@/test/openApp'
import { server } from '@/test/server'

it.each([
  [/Notifications/, 'Notifications'],
  [/Your account/, 'Account'],
  [/FairShare/, 'Groups'],
])('leads from the header link %s to its page', async (link, title) => {
  await openApp('/groups/new')
  await screen.findByText('Ama Owusu')
  await userEvent.click(screen.getByRole('link', { name: link }))
  expect(
    await screen.findByRole('heading', { name: title }),
  ).toBeInTheDocument()
})

it('shows sign-in after a 401, without going to Keycloak by itself', async () => {
  const signIn = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue()
  await openApp('/notifications')
  server.use(
    http.get('http://api.test/api/v1/account', () =>
      HttpResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'No', details: [] } },
        { status: 401 },
      ),
    ),
  )
  expect(
    await screen.findByRole('button', { name: 'Sign in' }),
  ).toBeInTheDocument()
  expect(signIn).not.toHaveBeenCalled()
  signIn.mockRestore()
})
