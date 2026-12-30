import { focusManager } from '@tanstack/react-query'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, expect, it } from 'vitest'

import { queryClient } from '@/app/queryClient'
import {
  expense,
  groceries,
  group,
  groups,
  kofi,
  pageOf,
  recurring,
  settlement,
} from '@/test/data'
import { errorResponse, errors } from '@/test/errors'
import { mockGet } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'
import { server } from '@/test/server'

const url = 'http://api.test/api/v1/notifications'
const g = `/groups/${group.id}`
const itsPage = `${g}/expenses/${groceries.id}`

/** How many are unread, as the API would answer next. */
let unread = 0

beforeEach(() => {
  unread = 2
  mockGroup()
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/join-requests', [])
  server.use(
    http.get(`${url}/unread-count`, () => HttpResponse.json({ count: unread })),
  )
})
afterEach(() => focusManager.setFocused(undefined))

/** Answers that so many were marked, and keeps what each request asked for. */
function mockMarking(updated = 1) {
  const asked: string[] = []
  server.use(
    http.patch(`${url}/read-all`, ({ request }) => {
      asked.push(decodeURIComponent(new URL(request.url).search))
      unread = Math.max(0, unread - updated)
      return HttpResponse.json({ updated })
    }),
  )
  return asked
}

const bell = () =>
  within(screen.getByRole('banner')).getByRole('button', {
    name: /^Notifications/,
  })
const loaded = () =>
  screen.findByRole('heading', { level: 1, name: groceries.title })
/** Long enough for a request that shouldn't be there to have left. */
const aWhile = () => act(() => new Promise((done) => setTimeout(done, 100)))
const countAgain = () =>
  act(() =>
    queryClient.refetchQueries({
      queryKey: ['notifications', 'unread-count'],
    }),
  )

it('marks an expense’s notification when it’s opened from its group', async () => {
  mockGet(
    '/api/v1/groups/{groupId}/expenses',
    pageOf([expense(groceries.title, [kofi], { id: groceries.id })]),
  )
  // Nothing is about the group itself, so only the expense's one is left to mark.
  const asked: string[] = []
  server.use(
    http.patch(`${url}/read-all`, ({ request }) => {
      const { search, searchParams } = new URL(request.url)
      asked.push(search)
      const updated = searchParams.has('resourceId') ? 1 : 0
      unread -= updated
      return HttpResponse.json({ updated })
    }),
  )
  const router = await openApp(g)
  await waitFor(() =>
    expect(bell()).toHaveAccessibleName('Notifications, 2 new'),
  )

  await userEvent.click(
    await screen.findByRole('link', { name: new RegExp(groceries.title) }),
  )

  await waitFor(() =>
    expect(bell()).toHaveAccessibleName('Notifications, 1 new'),
  )
  expect(router.state.location.pathname).toBe(itsPage)
  // The group's first page asked before it, about the group.
  expect(asked.at(-1)).toBe(`?groupId=${group.id}&resourceId=${groceries.id}`)
})

it.each([
  [
    'a payment',
    `${g}/settlements/${settlement.id}`,
    `resourceId=${settlement.id}`,
  ],
  [
    'a recurring expense',
    `${g}/recurring-expenses/${recurring.id}`,
    `resourceId=${recurring.id}`,
  ],
  ['the balances', `${g}/balances`, 'type=BALANCE_REMINDER'],
  [
    'the people',
    `${g}/people`,
    'type=MEMBER_JOINED&type=MEMBER_LEFT&type=JOIN_REQUESTED',
  ],
  ['the group', g, 'type=GROUP_ARCHIVED&type=GROUP_REACTIVATED'],
])('asks about what leads to %s', async (_, path, query) => {
  const asked = mockMarking()
  await openApp(path)

  await waitFor(() => expect(asked).toEqual([`?groupId=${group.id}&${query}`]))
})

it('asks nothing when nothing is unread', async () => {
  unread = 0
  const asked = mockMarking()
  await openApp(itsPage)
  await loaded()
  await aWhile()

  expect(asked).toEqual([])
})

it('asks again only once the number goes up', async () => {
  const asked = mockMarking(0)
  await openApp(itsPage)
  await waitFor(() => expect(asked).toHaveLength(1))
  await countAgain()
  await aWhile()
  expect(asked).toHaveLength(1)

  unread = 3
  await countAgain()
  await waitFor(() => expect(asked).toHaveLength(2))
})

it('waits for the tab to be looked at', async () => {
  focusManager.setFocused(false)
  const asked = mockMarking()
  await openApp(itsPage)
  await loaded()
  await aWhile()
  expect(asked).toEqual([])

  act(() => focusManager.setFocused(true))
  await waitFor(() => expect(asked).toHaveLength(1))
})

it('says nothing when it fails, and doesn’t try again', async () => {
  let asked = 0
  server.use(
    http.patch(`${url}/read-all`, () => {
      asked++
      return errorResponse(errors.serverError)
    }),
  )
  await openApp(itsPage)
  await waitFor(() => expect(asked).toBe(1))
  await countAgain()
  await aWhile()

  expect(asked).toBe(1)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(bell()).toHaveAccessibleName('Notifications, 2 new')
})
