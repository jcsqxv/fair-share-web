import { StrictMode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { AuthProvider } from 'react-oidc-context'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, expect, it } from 'vitest'

import { queryClient } from '@/app/queryClient'
import { routes } from '@/app/routes'
import { userManager } from '@/auth/session'
import { errorResponse, errors } from '@/test/errors'
import { server } from '@/test/server'

const url = 'http://api.test/api/v1/email/unsubscribe'
let sent: { token: string | null; authorization: string | null }[]

const answer = (respond: () => Response) =>
  server.use(
    http.post(url, ({ request }) => {
      sent.push({
        token: new URL(request.url).searchParams.get('token'),
        authorization: request.headers.get('Authorization'),
      })
      return respond()
    }),
  )

/** As from an email: a new tab, without a session. */
const open = (path: string) =>
  render(
    <StrictMode>
      <AuthProvider userManager={userManager}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider
            router={createMemoryRouter(routes, { initialEntries: [path] })}
          />
        </QueryClientProvider>
      </AuthProvider>
    </StrictMode>,
  )

beforeEach(async () => {
  sent = []
  queryClient.clear()
  await userManager.removeUser()
})

it.each([
  ['REMINDERS', /won’t get reminders by email/],
  ['ACTIVITY', /won’t get emails about activity/],
])('turns off %s, once and without a session', async (unsubscribed, words) => {
  answer(() => HttpResponse.json({ unsubscribed }))
  open('/unsubscribe?token=a%2Bb')
  expect(
    await screen.findByRole('heading', { name: 'You’re unsubscribed' }),
  ).toBeVisible()
  expect(screen.getByRole('alert')).toHaveTextContent(words)
  expect(
    screen.getByRole('link', { name: 'Change email settings' }),
  ).toHaveAttribute('href', '/account/emails')
  expect(sent).toEqual([{ token: 'a+b', authorization: null }])
})

it('says when the link doesn’t work', async () => {
  answer(() =>
    errorResponse({
      status: 400,
      code: 'INVALID_UNSUBSCRIBE_TOKEN',
      message: 'This unsubscribe link is not valid.',
      details: [],
    }),
  )
  open('/unsubscribe?token=old')
  expect(
    await screen.findByRole('heading', { name: 'This link doesn’t work' }),
  ).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  expect(
    screen.getByRole('link', { name: 'Change email settings' }),
  ).toBeVisible()
})

it('asks for nothing without a token', async () => {
  answer(() => HttpResponse.json({ unsubscribed: 'ACTIVITY' }))
  open('/unsubscribe')
  expect(
    await screen.findByRole('heading', { name: 'This link doesn’t work' }),
  ).toBeVisible()
  expect(sent).toEqual([])
})

it('can be tried again after a failure', async () => {
  answer(() => errorResponse(errors.rateLimited))
  open('/unsubscribe?token=abc')
  const again = await screen.findByRole('button', { name: 'Try again' })
  expect(sent).toHaveLength(1)
  answer(() => HttpResponse.json({ unsubscribed: 'ACTIVITY' }))
  await userEvent.click(again)
  expect(
    await screen.findByRole('heading', { name: 'You’re unsubscribed' }),
  ).toBeVisible()
})
