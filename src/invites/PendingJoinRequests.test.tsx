import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http } from 'msw'
import { beforeEach, expect, it } from 'vitest'

import { groups, joinRequest, pageOf } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError, mockPost } from '@/test/mockApi'
import { openApp } from '@/test/openApp'
import { server } from '@/test/server'

const url = '/api/v1/account/join-requests'
const cancelUrl = '/api/v1/account/join-requests/{requestId}/cancel'

beforeEach(() => {
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/to-do', [])
})

const row = () => screen.findByRole('button', { name: /^Book club/ })

const withdraw = async () => {
  await userEvent.click(await row())
  await userEvent.click(
    screen.getByRole('button', { name: 'Withdraw request' }),
  )
  await userEvent.click(screen.getByRole('button', { name: 'Withdraw' }))
}

it('shows only the requests still waiting', async () => {
  mockGet(url, [
    joinRequest,
    { ...joinRequest, id: 'old', groupName: 'Chess', status: 'REJECTED' },
  ])
  await openApp('/')
  expect(await row()).toHaveTextContent(
    'Book club Asked to join on 24 December Waiting',
  )
  expect(screen.queryByText('Chess')).not.toBeInTheDocument()
})

it('withdraws a request once it is confirmed', async () => {
  mockGet(url, [joinRequest])
  const sent = mockPost(cancelUrl, { ...joinRequest, status: 'CANCELLED' })
  await openApp('/')
  await row()

  mockGet(url, [{ ...joinRequest, status: 'CANCELLED' }])
  await withdraw()
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: /^Book club/ }),
    ).not.toBeInTheDocument(),
  )
  expect(screen.getByRole('heading', { name: 'Your groups' })).toHaveFocus()
  expect(sent.map(({ path }) => path)).toEqual([
    `/api/v1/account/join-requests/${joinRequest.id}/cancel`,
  ])
})

it('shows the new group when an admin let the person in first', async () => {
  mockGet(url, [joinRequest])
  mockPost(cancelUrl, errors.alreadyDecided)
  await openApp('/')
  await row()

  mockGet(url, [{ ...joinRequest, status: 'APPROVED' }])
  mockGet(
    '/api/v1/groups',
    pageOf([{ ...groups[0]!, id: 'book-club', name: 'Book club' }, ...groups]),
  )
  await withdraw()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This join request was already approved.',
  )
  expect(
    await screen.findByRole('link', { name: /^Book club/ }),
  ).toBeInTheDocument()
})

it('keeps the groups when the requests cannot be loaded', async () => {
  mockGetError(url, errors.rateLimited)
  await openApp('/')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t load your requests',
  )
  expect(
    await screen.findByRole('link', { name: /^Flat 4B/ }),
  ).toBeInTheDocument()
})

it('does not wait for the groups', async () => {
  mockGet(url, [joinRequest])
  server.use(http.get('http://api.test/api/v1/groups', () => delay('infinite')))
  await openApp('/')
  expect(await row()).toBeInTheDocument()
  expect(screen.getByText('Loading your groups…')).toBeInTheDocument()
})

it('opens a request in place, and asks before withdrawing it', async () => {
  mockGet(url, [joinRequest])
  const sent = mockPost(cancelUrl, { ...joinRequest, status: 'CANCELLED' })
  await openApp('/')
  const button = await row()
  expect(button).toHaveAttribute('aria-expanded', 'false')
  expect(
    screen.queryByRole('button', { name: 'Withdraw request' }),
  ).not.toBeInTheDocument()
  await userEvent.click(button)
  expect(button).toHaveAttribute('aria-expanded', 'true')
  await userEvent.click(
    screen.getByRole('button', { name: 'Withdraw request' }),
  )
  expect(screen.getByRole('alertdialog')).toHaveAccessibleName(
    'Withdraw your request?',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Keep waiting' }))
  expect(await row()).toBeInTheDocument()
  expect(sent).toEqual([])
})
