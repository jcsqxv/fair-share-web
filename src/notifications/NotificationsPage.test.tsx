import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { focusManager } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { shapeOf } from '@/account/shapes'
import { endSession } from '@/auth/session'
import {
  groceries,
  group,
  groups,
  kofi,
  notification,
  pageOf,
  settlement,
  wantsToJoin,
} from '@/test/data'
import { errorResponse, errors } from '@/test/errors'
import { mockGet, mockGetError, mockPatch, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'
import { server } from '@/test/server'

const url = '/api/v1/notifications'
const countUrl = `${url}/unread-count` as const
const readUrl = `${url}/{notificationId}/read` as const
const home = `/groups/${group.id}`

const paid = notification(
  'SETTLEMENT_INITIATED',
  'Kofi says GHS 50.00 is paid',
  {
    body: 'Reference: MP261226. Confirm it once you’ve received it.',
    resourceType: 'SETTLEMENT',
    resourceId: settlement.id,
  },
)
const asked = notification('JOIN_REQUESTED', 'Jude asked to join Flat 4B', {
  resourceType: 'JOIN_REQUEST',
  resourceId: wantsToJoin.id,
})
const added = notification('EXPENSE_ADDED', 'Kofi added Groceries', {
  resourceType: 'EXPENSE',
  resourceId: groceries.id,
  read: true,
})
const three = [paid, asked, added]

beforeEach(() => {
  mockGroup()
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
  mockGet(url, pageOf(three))
  mockGet(countUrl, { count: 2 })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  focusManager.setFocused(undefined)
})

const onPhone = () =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (media) =>
      Object.assign(new EventTarget(), {
        media,
        matches: false,
      }) as MediaQueryList,
  )
const list = async () =>
  within(await screen.findByRole('navigation', { name: 'Notifications' }))
const row = async (name: RegExp) => (await list()).findByRole('link', { name })
const bell = () =>
  within(screen.getByRole('banner')).getByRole('link', {
    name: /^Notifications/,
  })
const text = (element: HTMLElement) =>
  element.textContent.replace(/\s+/g, ' ').trim()

it('lists them, saying which are unread', async () => {
  await openApp('/notifications')
  const nav = await list()
  await waitFor(() =>
    expect(nav.getAllByRole('link').map(text)).toEqual([
      'Kofi says GHS 50.00 is paid Flat 4B, 1 December Unread',
      'Jude asked to join Flat 4B Flat 4B, 1 December Unread',
      'Kofi added Groceries Flat 4B, 1 December',
    ]),
  )
  expect(bell()).toHaveAccessibleName('Notifications, 2 new')
})

it('shows the shape of whom one is about, or else an icon', async () => {
  const actor = { id: kofi.userId, displayName: kofi.displayName }
  mockGet(url, pageOf([{ ...paid, actor }, asked]))
  await openApp('/notifications')
  const theirs = await row(/^Kofi says/)
  expect(theirs.querySelector('[data-slot=avatar] path')).toHaveAttribute(
    'd',
    shapeOf(kofi.userId).path,
  )
  expect(theirs.querySelector('[data-slot=avatar]')).toHaveClass(
    'bg-waiting-icon',
  )
  const nobody = await row(/^Jude asked/)
  expect(nobody.querySelector('[data-slot=avatar]')).toBeNull()
  expect(nobody.querySelector('.lucide-users')).toBeInTheDocument()
})

it('shows the newest without marking it read, until it is used', async () => {
  const sent = mockPatch(readUrl, { ...paid, read: true })
  await openApp('/notifications')
  const arrived = await screen.findByRole('button', { name: 'It arrived' })
  expect(await row(/^Kofi says/)).toHaveAttribute('aria-current', 'true')
  expect(sent).toEqual([])
  await userEvent.click(arrived)
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.path).toBe(`${url}/${paid.id}/read`)
})

it('marks the opened one as read, where it stands', async () => {
  const sent = mockPatch(readUrl, { ...asked, read: true })
  mockGet('/api/v1/groups/{groupId}/join-requests', [wantsToJoin])
  const router = await openApp('/notifications')
  const link = await row(/^Jude asked/)
  expect(bell()).toHaveAccessibleName('Notifications, 2 new')
  mockGet(countUrl, { count: 1 })
  await userEvent.click(link)
  await waitFor(() => expect(link).not.toHaveTextContent('Unread'))
  await waitFor(() =>
    expect(bell()).toHaveAccessibleName('Notifications, 1 new'),
  )
  expect(sent).toHaveLength(1)
  expect(router.state.location.pathname).toBe(`/notifications/${asked.id}`)
  expect((await list()).getAllByRole('link')[1]).toBe(link)
  // So the keyboard goes on from there.
  expect(link).toHaveFocus()
})

it('lets someone in from there', async () => {
  mockPatch(readUrl, { ...asked, read: true })
  mockGet('/api/v1/groups/{groupId}/join-requests', [
    { ...wantsToJoin, id: 'someone-else' },
    wantsToJoin,
  ])
  const sent = mockPost(
    '/api/v1/groups/{groupId}/join-requests/{requestId}/approve',
    { ...wantsToJoin, status: 'APPROVED' },
  )
  await openApp(`/notifications/${asked.id}`)
  const letIn = await screen.findByRole('button', { name: 'Let Jude in' })
  mockGet('/api/v1/groups/{groupId}/join-requests', [])
  await userEvent.click(letIn)
  expect(await screen.findByText('Jude Addo is in')).toBeInTheDocument()
  expect(sent.map(({ path }) => path)).toEqual([
    `/api/v1${home}/join-requests/${wantsToJoin.id}/approve`,
  ])
  expect(screen.queryByText(/already answered/)).toBeNull()
})

it('says when a request no longer waits', async () => {
  mockPatch(readUrl, { ...asked, read: true })
  await openApp(`/notifications/${asked.id}`)
  expect(
    await screen.findByText('This request was already answered or withdrawn.'),
  ).toBeInTheDocument()
})

it('shows what an expense changes, and leads to it', async () => {
  await openApp(`/notifications/${added.id}`)
  expect(
    await screen.findByRole('heading', { name: 'Groceries' }),
  ).toBeInTheDocument()
  expect(
    screen.getByText('Kofi added Groceries, in Flat 4B'),
  ).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Open expense' })).toHaveAttribute(
    'href',
    `${home}/expenses/${groceries.id}`,
  )
})

it('opens one that is too old for the loaded part of the list', async () => {
  const old = notification('GROUP_REACTIVATED', 'Esi reopened Flat 4B')
  mockPatch(readUrl, { ...old, read: true })
  await openApp(`/notifications/${old.id}`)
  expect(
    await screen.findByRole('heading', { name: 'Esi reopened Flat 4B' }),
  ).toBeInTheDocument()
})

it.each([
  [
    'what it was about is gone',
    '/api/v1/groups/{groupId}/expenses/{expenseId}',
    { ...errors.notFound, code: 'EXPENSE_NOT_FOUND' },
    'This expense is no longer there.',
  ],
  [
    'the person left the group',
    '/api/v1/groups/{groupId}',
    errors.accessDenied,
    'You’re not in this group any more.',
  ],
] as const)('says so when %s', async (_, path, error, message) => {
  mockGetError(path, error)
  await openApp(`/notifications/${added.id}`)
  expect(await screen.findByText(message)).toBeInTheDocument()
  expect(await list()).toBeDefined()
  expect(screen.queryByRole('alert')).toBeNull()
})

it('says when the notification itself is gone', async () => {
  mockPatch(readUrl, {
    ...errors.notFound,
    code: 'NOTIFICATION_NOT_FOUND',
  })
  await openApp('/notifications/gone')
  expect(
    await screen.findByText('This notification is no longer there.'),
  ).toBeInTheDocument()
})

it('goes straight to what it is about on a phone', async () => {
  onPhone()
  const sent = mockPatch(readUrl, { ...paid, read: true })
  const router = await openApp('/notifications')
  await userEvent.click(await row(/^Kofi says/))
  await waitFor(() =>
    expect(router.state.location.pathname).toBe(
      `${home}/settlements/${settlement.id}`,
    ),
  )
  await waitFor(() => expect(sent).toHaveLength(1))
  const [back] = await screen.findAllByRole('link', {
    name: 'Back to Notifications',
  })
  await userEvent.click(back!)
  expect(await row(/^Kofi says/)).not.toHaveTextContent('Unread')
})

it('marks all as read', async () => {
  const sent = mockPatch(`${url}/read-all`, { updated: 2 })
  await openApp('/notifications')
  const button = await screen.findByRole('button', { name: 'Mark all as read' })
  mockGet(countUrl, { count: 0 })
  await userEvent.click(button)
  const done = await screen.findByText('All marked as read')
  expect(done.closest('[role=status]')).toHaveFocus()
  await waitFor(() => expect(bell()).toHaveAccessibleName('Notifications'))
  const nav = await list()
  await waitFor(() => {
    expect(nav.queryByText('Unread')).toBeNull()
    expect(button).not.toBeInTheDocument()
  })
  expect(sent).toHaveLength(1)
})

it('shows 20 at a time', async () => {
  const many = Array.from({ length: 21 }, (_, i) =>
    notification('MEMBER_JOINED', `Person ${i} joined`, { read: true }),
  )
  mockGet(url, (from) => pageOf(many, Number(from.searchParams.get('page'))))
  await openApp('/notifications')
  expect(await screen.findByText('20 of 21')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
  expect(await row(/^Person 20/)).toBeInTheDocument()
})

it('says when there are none', async () => {
  mockGet(url, pageOf([]))
  mockGet(countUrl, { count: 0 })
  await openApp('/notifications')
  expect(
    await screen.findByRole('heading', { name: 'Nothing yet' }),
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Mark/ })).toBeNull()
})

/** Counts how often the number is asked for. */
function countAsks(answer: () => Response) {
  let asks = 0
  server.use(
    http.get(`http://api.test${countUrl}`, () => {
      asks++
      return answer()
    }),
  )
  return () => asks
}
const later = (seconds: number) =>
  act(() => vi.advanceTimersByTimeAsync(seconds * 1000))

it('keeps asking for the number, but not once hidden or signed out', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  let count = 1
  const asks = countAsks(() => HttpResponse.json({ count }))
  await openApp('/notifications')
  await waitFor(() =>
    expect(bell()).toHaveAccessibleName('Notifications, 1 new'),
  )
  expect(asks()).toBe(1)
  // Something happened, so the list is out of date as well.
  const newer = notification('MEMBER_JOINED', 'Yaw joined Flat 4B')
  mockGet(url, pageOf([newer, ...three]))
  count = 2
  await later(46)
  await waitFor(() =>
    expect(bell()).toHaveAccessibleName('Notifications, 2 new'),
  )
  expect(await row(/^Yaw joined/)).toBeInTheDocument()

  act(() => focusManager.setFocused(false))
  const before = asks()
  await later(200)
  expect(asks()).toBe(before)

  act(() => focusManager.setFocused(true))
  await waitFor(() => expect(asks()).toBeGreaterThan(before))
  await act(endSession)
  const atEnd = asks()
  await later(200)
  expect(asks()).toBe(atEnd)
})

it('waits as long as the API asks before the next try', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const asks = countAsks(() =>
    errorResponse({ ...errors.rateLimited, retryAfter: 120 }),
  )
  await openApp('/notifications')
  await list()
  await waitFor(() => expect(asks()).toBe(1))
  await later(60)
  act(() => focusManager.setFocused(false))
  act(() => focusManager.setFocused(true))
  await later(50)
  expect(asks()).toBe(1)
  await later(20)
  await waitFor(() => expect(asks()).toBe(2))
})

it('shows what someone said about an expense', async () => {
  mockGet(
    url,
    pageOf([
      notification('EXPENSE_OBJECTED', 'Kofi objected to Groceries', {
        body: 'I was away that week.',
        resourceType: 'EXPENSE',
        resourceId: groceries.id,
      }),
    ]),
  )
  await openApp('/notifications')
  expect(await screen.findByText('I was away that week.')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Open expense' })).toHaveAttribute(
    'href',
    `/groups/${group.id}/expenses/${groceries.id}`,
  )
})

it('shows a kind it doesn’t know', async () => {
  mockGet(
    url,
    pageOf([
      notification('SOMETHING_NEW' as 'EXPENSE_ADDED', 'Something new', {
        resourceType: 'SOMETHING' as 'EXPENSE',
      }),
    ]),
  )
  await openApp('/notifications')
  expect(await row(/^Something new/)).toBeVisible()
  expect(await screen.findByRole('link', { name: 'Open group' })).toBeVisible()
})
