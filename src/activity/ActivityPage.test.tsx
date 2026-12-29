import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import { activity, ama, esi, group, kofi, pageOf } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/audit-logs'
const home = `/groups/${group.id}`
const entries = [
  activity('EXPENSE_CREATED', kofi, {
    resourceId: 'expense-1',
    after: { title: 'Electricity', amount: 5000 },
  }),
  activity('SETTLEMENT_CONFIRMED', ama, { resourceId: 'payment-1' }),
  activity('RECURRING_EXPENSE_PAUSED', kofi, {
    resourceId: 'recurring-1',
    after: { title: 'Rent' },
  }),
  activity('GROUP_CREATED', ama),
]

beforeEach(() => {
  mockGroup()
  mockGet(url, pageOf(entries))
})

it('lists what happened, and links to what it was about', async () => {
  await openApp(`${home}/activity`)
  expect(
    await screen.findByRole('link', { name: /^Kofi added Electricity/ }),
  ).toHaveAttribute('href', `${home}/expenses/expense-1`)
  expect(
    screen.getByRole('link', { name: /^You confirmed a payment/ }),
  ).toHaveAttribute('href', `${home}/settlements/payment-1`)
  expect(
    screen.getByRole('link', { name: /^Kofi paused Rent/ }),
  ).toHaveAttribute('href', `${home}/recurring-expenses/recurring-1`)
  expect(screen.getByText('You created the group')).toBeVisible()
  expect(screen.queryByRole('link', { name: /created the group/ })).toBeNull()
})

it('shows twenty at a time', async () => {
  const many = Array.from({ length: 21 }, (_, i) =>
    activity('EXPENSE_CREATED', kofi, {
      id: `entry-${i}`,
      after: { title: `No ${i}`, amount: 100 },
    }),
  )
  mockGet(url, ({ searchParams }) =>
    pageOf(many, Number(searchParams.get('page') ?? 0)),
  )
  await openApp(`${home}/activity`)
  expect(await screen.findByText('20 of 21')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
  expect(await screen.findByRole('link', { name: /No 20/ })).toBeVisible()
})

it('searches, and filters by type and person', async () => {
  const asked: URLSearchParams[] = []
  mockGet(url, ({ searchParams }) => {
    asked.push(searchParams)
    return pageOf(searchParams.has('q') ? [] : entries)
  })
  await openApp(`${home}/activity`)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Filter and sort' }),
  )
  await userEvent.click(screen.getByRole('button', { name: /^Show:/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Payments' }))
  await userEvent.click(
    await screen.findByRole('button', { name: 'Esi Boateng' }),
  )
  await userEvent.click(screen.getByRole('button', { name: 'Oldest' }))
  await userEvent.type(
    screen.getByRole('searchbox', { name: 'Search activity or people' }),
    'rent',
  )
  expect(await screen.findByText('No changes match “rent”')).toHaveRole(
    'status',
  )
  expect(Object.fromEntries(asked.at(-1)!)).toMatchObject({
    q: 'rent',
    resourceType: 'SETTLEMENT',
    actorId: esi.userId,
    sort: 'timestamp,asc',
  })
})

it('keeps what is listed when a filter fails', async () => {
  await openApp(`${home}/activity`)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Filter and sort' }),
  )
  mockGetError(url, errors.rateLimited)
  await userEvent.click(screen.getByRole('button', { name: 'Oldest' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/from before/)
  expect(screen.getByRole('link', { name: /Electricity/ })).toBeVisible()
})

it('shows it to every member, without filters for what only admins see', async () => {
  const asked: URLSearchParams[] = []
  mockGet(url, ({ searchParams }) => {
    asked.push(searchParams)
    return pageOf(entries)
  })
  mockGet('/api/v1/groups/{groupId}', {
    ...group,
    activeMembers: group.activeMembers.map((one) => ({
      ...one,
      role:
        one.userId === ama.userId ? ('MEMBER' as const) : ('ADMIN' as const),
    })),
  })
  // An address from an admin does no harm.
  await openApp(`${home}/activity?show=INVITE`)
  expect(
    await screen.findByRole('link', { name: /^Kofi added Electricity/ }),
  ).toBeVisible()
  expect(asked.at(-1)?.has('resourceType')).toBe(false)
  await userEvent.click(screen.getByRole('button', { name: 'Filter and sort' }))
  expect(screen.getByRole('button', { name: 'Payments' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Invite links' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Requests to join' })).toBeNull()
})

it('says so when the person left the group meanwhile', async () => {
  mockGetError(url, errors.accessDenied)
  await openApp(`${home}/activity`)
  expect(
    await screen.findByRole('heading', { name: 'Only members can see this' }),
  ).toBeVisible()
})
