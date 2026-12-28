import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { userManager } from '@/auth/session'
import { groups, pageOf } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { openApp } from '@/test/openApp'

it.each([
  ['/', /Notifications/, 'Notifications'],
  ['/', /your account/, 'Your account'],
  ['/account', 'FairShare, home', 'Your groups'],
])('on %s, leads from the link %s to its page', async (path, link, title) => {
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
  await openApp(path)
  await screen.findByRole('link', { name: /Ama Owusu, your account/ })
  await userEvent.click(screen.getByRole('link', { name: link }))
  expect(
    await screen.findByRole('heading', { name: title }),
  ).toBeInTheDocument()
})

it('shows sign-in after a 401, without going to Keycloak by itself', async () => {
  const signIn = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue()
  await openApp('/notifications', () =>
    mockGetError('/api/v1/account', errors.unauthorized),
  )
  expect(
    await screen.findByRole('button', { name: 'Sign in' }),
  ).toBeInTheDocument()
  expect(signIn).not.toHaveBeenCalled()
  signIn.mockRestore()
})
