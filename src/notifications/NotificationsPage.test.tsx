import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { focusManager } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { shapeOf } from '@/account/shapes'
import { queryClient } from '@/app/queryClient'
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

/** Answers with those that match, as the API does. */
const mockList = (all: (typeof paid)[]) =>
  mockGet(url, ({ searchParams }) =>
    pageOf(
      all.filter(
        (one) =>
          (searchParams.get('read') !== 'false' || !one.read) &&
          one.title.includes(searchParams.get('q') ?? ''),
      ),
      Number(searchParams.get('page') ?? 0),
    ),
  )

beforeEach(() => {
  mockGroup()
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
  mockList(three)
  // For one that was read before, as it's read again when it's opened.
  mockPatch(readUrl, added)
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
  within(screen.getByRole('banner')).getByRole('button', {
    name: /^Notifications/,
  })
const text = (element: HTMLElement) =>
  element.textContent.replace(/\s+/g, ' ').trim()

it('lists them, saying which are unread', async () => {
  await openApp('/notifications?show=read')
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
  const nav = await list()
  await nav.findByRole('link', { name: /^Jude asked/ })
  expect(nav.queryByRole('link', { name: /^Kofi says/ })).toBeNull()
})

it('marks all as read', async () => {
  const sent = mockPatch(`${url}/read-all`, { updated: 2 })
  await openApp('/notifications')
  const button = await screen.findByRole('button', { name: 'Mark all as read' })
  mockGet(countUrl, { count: 0 })
  mockList(three.map((one) => ({ ...one, read: true })))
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
  mockList(many)
  await openApp('/notifications?show=read')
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

const said = notification('COMMENT_ADDED', 'Kofi commented on Groceries', {
  body: 'From which market?',
  resourceType: 'EXPENSE',
  resourceId: groceries.id,
})

it.each([
  [said, 'Open expense', `${home}/expenses/${groceries.id}#comments`],
  [
    {
      ...said,
      title: 'Kofi commented on the payment of GHS 50.00 to you',
      resourceType: 'SETTLEMENT',
      resourceId: settlement.id,
    },
    'Open payment',
    `${home}/settlements/${settlement.id}#comments`,
  ],
] as const)('shows a comment, and leads to it', async (one, label, to) => {
  mockGet(url, pageOf([one]))
  await openApp('/notifications')
  expect(await screen.findByText('From which market?')).toBeVisible()
  expect(screen.getByText(`${one.title}, in Flat 4B`)).toBeVisible()
  expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', to)
})

it('keeps one unread that got another comment meanwhile, without asking on', async () => {
  const newer = {
    ...said,
    title: 'Esi and Kofi commented on Groceries',
    body: 'The one in Osu.',
  }
  mockList([said, paid])
  const sent = mockPatch(readUrl, newer)
  await openApp('/notifications')
  const link = await row(/^Kofi commented/)
  mockList([newer, paid])
  await userEvent.click(link)
  expect(await screen.findByText('The one in Osu.')).toBeVisible()
  expect(await row(/^Esi and Kofi commented/)).toHaveTextContent('Unread')
  act(() => focusManager.setFocused(false))
  act(() => focusManager.setFocused(true))
  await act(() => new Promise((resolve) => setTimeout(resolve, 300)))
  expect(sent).toHaveLength(1)

  // Opening it again reads that one too.
  mockPatch(readUrl, { ...paid, read: true })
  await userEvent.click(await row(/^Kofi says/))
  const again = mockPatch(readUrl, { ...newer, read: true })
  await userEvent.click(await row(/^Esi and Kofi commented/))
  await waitFor(() => expect(again).toHaveLength(1))
  await waitFor(async () =>
    expect(await row(/^Esi and Kofi commented/)).not.toHaveTextContent(
      'Unread',
    ),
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

const names = async () =>
  (await list())
    .queryAllByRole('link')
    .map((one) => text(one).split(' Flat')[0])
const kofis = 'Kofi says GHS 50.00 is paid'
const judes = 'Jude asked to join'
const kofis2 = 'Kofi added Groceries'
const press = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name }))

it('opens with the unread ones, and shows the read ones on request', async () => {
  const router = await openApp('/notifications')
  await row(/^Kofi says/)
  expect(await names()).toEqual([kofis, judes])
  await press('Show read')
  await waitFor(async () =>
    expect(await names()).toEqual([kofis, judes, kofis2]),
  )
  expect(router.state.location.search).toBe('?show=read')
  expect(screen.getByRole('button', { name: 'Hide read' })).toHaveFocus()
  await press('Hide read')
  await waitFor(async () => expect(await names()).toEqual([kofis, judes]))
  expect(router.state.location.search).toBe('')
})

it('keeps the one being read until another is chosen', async () => {
  let all = three
  mockGet('/api/v1/groups/{groupId}/join-requests', [wantsToJoin])
  mockGet(url, ({ searchParams }) =>
    pageOf(
      all.filter((one) => searchParams.get('read') !== 'false' || !one.read),
    ),
  )
  mockPatch(readUrl, { ...paid, read: true })
  await openApp('/notifications')
  await userEvent.click(await row(/^Kofi says/))
  await waitFor(async () =>
    expect(await row(/^Kofi says/)).not.toHaveTextContent('Unread'),
  )
  expect(await names()).toEqual([kofis, judes])

  // Loading the list again doesn't take it away either.
  const newer = notification('MEMBER_JOINED', 'Yaw joined', {
    createdAt: '2026-12-02T09:00:00Z',
  })
  all = [newer, { ...paid, read: true }, asked, added]
  await act(() =>
    queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  )
  await row(/^Yaw joined/)
  expect((await names()).slice(1).toSorted()).toEqual([judes, kofis])

  mockPatch(readUrl, { ...asked, read: true })
  const next = await row(/^Jude asked/)
  await userEvent.click(next)
  await waitFor(async () =>
    expect(await names()).toEqual(['Yaw joined', judes]),
  )
  expect(await row(/^Jude asked/)).toHaveFocus()
})

it('keeps the first one after it was used without choosing it', async () => {
  const sent = mockPatch(readUrl, { ...paid, read: true })
  await openApp('/notifications')
  await press('It didn’t arrive')
  await waitFor(() => expect(sent).toHaveLength(1))
  await waitFor(async () =>
    expect(await row(/^Kofi says/)).not.toHaveTextContent('Unread'),
  )
  expect(await names()).toEqual([kofis, judes])
  expect(await row(/^Kofi says/)).toHaveAttribute('aria-current', 'true')
  expect(screen.getByLabelText('Tell Kofi what’s wrong')).toBeVisible()
})

it('says when everything is read, with one button for the rest', async () => {
  mockList([added])
  mockGet(countUrl, { count: 0 })
  await openApp('/notifications')
  expect(
    await screen.findByRole('heading', { name: 'You’ve read everything' }),
  ).toBeVisible()
  expect(screen.getAllByRole('button', { name: 'Show read' })).toHaveLength(1)
  await press('Show read')
  expect(await row(/^Kofi added/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Hide read' })).toHaveFocus()
  await press('Hide read')
  await screen.findByRole('heading', { name: 'You’ve read everything' })
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Show read' })).toHaveFocus(),
  )
})

it('searches in read ones too, and says so', async () => {
  await openApp('/notifications')
  await userEvent.type(
    await screen.findByRole('searchbox', { name: 'Search notifications' }),
    'Groceries',
  )
  expect(
    await screen.findByText('1 notification matches. Read ones are included'),
  ).toHaveRole('status')
  expect(await names()).toEqual([kofis2])
  expect(
    screen.queryByRole('button', { name: /^(Show|Hide) read$/ }),
  ).toBeNull()
})

it('skips none when some were read before loading more', async () => {
  let all = Array.from({ length: 25 }, (_, i) =>
    notification('MEMBER_JOINED', `Person ${i} joined`, {
      createdAt: `2026-12-01T09:00:${59 - i}Z`,
    }),
  )
  mockGet(url, ({ searchParams }) =>
    pageOf(
      all.filter((one) => !one.read),
      Number(searchParams.get('page') ?? 0),
    ),
  )
  const read = (index: number) => {
    all = all.map((one, i) => (i === index ? { ...one, read: true } : one))
    mockPatch(readUrl, all[index]!)
  }
  await openApp('/notifications')
  for (const index of [0, 1]) {
    read(index)
    const name = new RegExp(`^Person ${index} `)
    await userEvent.click(await row(name))
    await waitFor(async () =>
      expect(await row(name)).not.toHaveTextContent('Unread'),
    )
  }
  expect(await screen.findByText('19 of 24')).toBeVisible()
  await press('Show more')
  await waitFor(async () => expect(await names()).toHaveLength(24))
})
