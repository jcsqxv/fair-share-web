import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import {
  account,
  group,
  groups,
  invite,
  joinRequest,
  pageOf,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const code = 'aB3_x-9'
const url = '/api/v1/invites/{code}'
const joinUrl = '/api/v1/groups/join'

beforeEach(() => {
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
})

const press = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name }))

it('says what the link is for, and sends nothing before a press', async () => {
  mockGet(url, invite)
  const sent = mockPost(joinUrl, joinRequest)
  await openApp(`/join/${code}`)
  expect(
    await screen.findByRole('heading', { name: 'Sunday football' }),
  ).toBeInTheDocument()
  expect(
    screen.getByText(/^14 members. An admin has to let you in/),
  ).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Not now' })).toHaveAttribute(
    'href',
    '/',
  )
  expect(sent).toEqual([])
})

it('asks to join, then shows the request on Home', async () => {
  mockGet(url, invite)
  const sent = mockPost(joinUrl, joinRequest)
  const router = await openApp(`/join/${code}`)
  mockGet('/api/v1/account/join-requests', [joinRequest])
  await press('Ask to join')
  expect(
    await screen.findByRole('button', { name: /^Book club/ }),
  ).toHaveAttribute('aria-expanded', 'true')
  expect(router.state.location.pathname).toBe('/')
  expect(sent.map(({ body }) => body)).toEqual([{ code }])
})

it('joins and opens the group when nobody has to approve', async () => {
  mockGet(url, { ...invite, memberCount: 1, approvalRequired: false })
  mockPost(joinUrl, group)
  mockGroup()
  const router = await openApp(`/join/${code}`)
  expect(
    await screen.findByText('1 member. You’ll be in straight away.'),
  ).toBeInTheDocument()
  await press('Join')
  await screen.findByRole('heading', { name: group.name })
  expect(router.state.location.pathname).toBe(`/groups/${group.id}`)
})

it('takes a member straight to the group', async () => {
  mockGet(url, { ...invite, groupId: group.id })
  mockGroup()
  const router = await openApp(`/join/${code}`)
  await screen.findByRole('heading', { name: group.name })
  expect(router.state.location.pathname).toBe(`/groups/${group.id}`)
})

it('does so too when they joined a moment ago', async () => {
  mockGet(url, { ...invite, approvalRequired: false })
  mockPost(joinUrl, errors.alreadyMember)
  mockGroup()
  await openApp(`/join/${code}`)
  await screen.findByRole('button', { name: 'Join' })
  mockGet(url, { ...invite, groupId: group.id })
  await press('Join')
  expect(
    await screen.findByRole('heading', { name: group.name }),
  ).toBeInTheDocument()
})

it('has no button to join a full group', async () => {
  mockGet(url, { ...invite, groupFull: true, memberLimit: 30 })
  await openApp(`/join/${code}`)
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('This group is full')
  expect(alert).toHaveTextContent(
    'A group can have up to 30 people. Ask an admin to make room.',
  )
  expect(screen.queryByRole('button', { name: /join/i })).toBeNull()
})

it('names no number for a full group without one', async () => {
  mockGet(url, { ...invite, groupFull: true, memberLimit: null })
  await openApp(`/join/${code}`)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This group has no room. Ask an admin to make some.',
  )
})

it('takes a member to a full group all the same', async () => {
  mockGet(url, { ...invite, groupId: group.id, groupFull: true })
  mockGroup()
  await openApp(`/join/${code}`)
  expect(
    await screen.findByRole('heading', { name: group.name }),
  ).toBeInTheDocument()
})

const dead = 'This invite link doesn’t work any more'

it.each([
  [errors.inviteNotFound, dead],
  [errors.inviteExpired, dead],
  [errors.archived, 'This group is archived'],
])('explains $code, before joining and after', async (error, title) => {
  mockGetError(url, error)
  await openApp(`/join/${code}`)
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(title)
  expect(alert).not.toHaveTextContent(/ID|aB3_x-9/)
  expect(
    screen.getByRole('link', { name: 'Use another link' }),
  ).toHaveAttribute('href', '/join')
})

it.each([
  [errors.inviteExpired, dead],
  [errors.archived, 'This group is archived'],
  [errors.groupFull, errors.groupFull.message],
  [errors.groupLimit, errors.groupLimit.message],
  [errors.rateLimited, 'Too many requests. You can try again in 12 seconds.'],
  ['no connection' as const, 'Couldn’t reach FairShare.'],
])('explains when joining fails', async (error, text) => {
  mockGet(url, invite)
  mockPost(joinUrl, error)
  await openApp(`/join/${code}`)
  await press('Ask to join')
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(text)
  expect(alert).not.toHaveTextContent(/ID|aB3_x-9/)
})

it('has no button to join for someone at the limit on groups', async () => {
  const active = groups.filter(({ status }) => status !== 'ARCHIVED').length
  mockGet(url, invite)
  await openApp(`/join/${code}`, () =>
    mockGet('/api/v1/account', { ...account, groupLimit: active }),
  )
  expect(await screen.findByText(/that’s the most/)).toHaveTextContent(
    'Leave one, or archive one you run, to join another.',
  )
  expect(screen.queryByRole('button', { name: 'Ask to join' })).toBeNull()
  expect(screen.getByRole('link', { name: 'See your groups' })).toHaveAttribute(
    'href',
    '/',
  )
  expect(screen.getByRole('link', { name: 'Not now' })).toBeInTheDocument()
})
