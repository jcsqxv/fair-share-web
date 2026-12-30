import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http } from 'msw'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import {
  ama,
  balancesOf,
  debt,
  esi,
  expense,
  expenseDetail,
  group,
  kofi,
  pageOf,
} from '@/test/data'
import { errorResponse, errors } from '@/test/errors'
import { mockDelete, mockGet, mockGetError, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'
import { server } from '@/test/server'

const url = '/api/v1/groups/{groupId}/expenses'
const home = `/groups/${group.id}`

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date('2026-12-26T12:00:00Z'),
    toFake: ['Date'],
  })
  mockGroup()
})
afterEach(() => {
  vi.useRealTimers()
})

const row = async (title: string) =>
  screen.findByRole('link', { name: new RegExp(`^${title} `) })

it('lists expenses by day, with who paid and each share', async () => {
  mockGet(
    url,
    pageOf([
      expense('Groceries', [ama]),
      expense('Electricity', [kofi, esi], { groupAmount: 12000 }),
      expense('Gas', [esi], { expenseDate: '2026-12-25' }),
      expense('Rent', [esi], { expenseDate: '2026-12-01' }),
    ]),
  )
  await openApp(home)

  const groceries = await row('Groceries')
  expect(groceries).toHaveTextContent('You paid 300.00 Your share 100.00')
  expect(groceries).toHaveAttribute('href', `${home}/expenses/groceries`)
  expect(await row('Electricity')).toHaveTextContent(
    'Kofi and Esi paid 120.00 Your share 40.00',
  )
  expect(
    screen.getAllByRole('heading', { level: 3 }).map((day) => day.textContent),
  ).toEqual(['Today', 'Yesterday', '1 December'])
})

it('says what an expense was in another currency', async () => {
  mockGet(
    url,
    pageOf([
      expense('Streaming', [esi], {
        groupAmount: 16800,
        originalAmount: 1500,
        originalCurrency: 'USD',
        yourShare: 500,
        yourShareCurrency: 'USD',
        yourGroupShare: 5600,
      }),
    ]),
  )
  await openApp(home)
  expect(await row('Streaming')).toHaveTextContent(
    'Esi paid, was USD 15.00 168.00 Your share 56.00',
  )
})

it('tells a share of nothing from no share', async () => {
  mockGet(
    url,
    pageOf([
      expense('One pesewa', [kofi], { groupAmount: 1, yourGroupShare: 0 }),
      expense('Taxi', [kofi], {
        yourShare: 0,
        yourGroupShare: 0,
        yourShareCurrency: null,
      }),
    ]),
  )
  await openApp(home)
  expect(await row('One pesewa')).toHaveTextContent('0.01 Your share 0.00')
  expect(await row('Taxi')).toHaveTextContent('You have no share')
})

it('makes each row one stop for the keyboard', async () => {
  mockGet(url, pageOf([expense('Groceries', [ama]), expense('Gas', [esi])]))
  await openApp(home)
  ;(await row('Groceries')).focus()
  await userEvent.tab()
  expect(await row('Gas')).toHaveFocus()
})

it('marks what a recurring expense made, and what was deleted', async () => {
  mockGet(
    url,
    pageOf([
      expense('Rent', [esi], { recurringExpenseId: 'monthly-rent' }),
      expense('Mistake', [kofi], { deleted: true }),
    ]),
  )
  await openApp(home)
  expect(await row('Rent')).toHaveTextContent('Esi paid, recurring')
  const mistake = await row('Mistake')
  expect(mistake).toHaveTextContent('Deleted, doesn’t count')
  expect(mistake).not.toHaveTextContent('Your share')
})

it('loads more a page at a time', async () => {
  const many = Array.from({ length: 21 }, (_, n) => expense(`No ${n}`, [kofi]))
  mockGet(url, ({ searchParams }) =>
    pageOf(many, Number(searchParams.get('page') ?? 0)),
  )
  await openApp(home)
  expect(await screen.findByText('20 of 21')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
  const added = await screen.findByRole('link', { name: /^No 20 / })
  await waitFor(() => expect(added).toHaveFocus())
  expect(screen.getByText('All 21')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
  // The same day goes on, instead of starting again.
  expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(1)

  await userEvent.click(screen.getByRole('button', { name: 'Show less' }))
  expect(await screen.findByText('20 of 21')).toBeVisible()
  expect(screen.queryByRole('link', { name: /^No 20 / })).toBeNull()
  // The focus moves just after the list is shorter.
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Show more' })).toHaveFocus(),
  )
})

it('keeps what is listed when the next page fails', async () => {
  const many = Array.from({ length: 21 }, (_, n) => expense(`No ${n}`, [kofi]))
  mockGet(url, pageOf(many))
  await openApp(home)
  const more = await screen.findByRole('button', { name: 'Show more' })
  mockGetError(url, errors.rateLimited)
  await userEvent.click(more)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t load more expenses',
  )
  expect(screen.getByRole('link', { name: /^No 0 / })).toBeVisible()
})

it('invites the first expense', async () => {
  await openApp(home)
  expect(
    await screen.findByRole('heading', { name: 'Nothing here yet' }),
  ).toBeVisible()
  // Beside the group's name, and here.
  const add = screen.getAllByRole('link', { name: 'Add expense' })
  expect(add).toHaveLength(2)
  expect(add[1]).toHaveAttribute('href', `${home}/expenses/new`)
  expect(screen.getByRole('link', { name: 'Invite people' })).toHaveAttribute(
    'href',
    `${home}/people`,
  )
})

it('leaves inviting people to admins', async () => {
  mockGet('/api/v1/groups/{groupId}', {
    ...group,
    activeMembers: [{ ...ama, role: 'MEMBER' }, kofi],
  })
  await openApp(home)
  await screen.findByRole('heading', { name: 'Nothing here yet' })
  expect(screen.getAllByRole('link', { name: 'Add expense' })).toHaveLength(2)
  expect(screen.queryByRole('link', { name: 'Invite people' })).toBeNull()
})

it('offers nothing to add in an archived group', async () => {
  mockGet('/api/v1/groups/{groupId}', { ...group, status: 'ARCHIVED' })
  await openApp(home)
  await screen.findByRole('heading', { name: 'Nothing here yet' })
  expect(screen.queryByRole('link', { name: /^(Add|Invite)/ })).toBeNull()
  expect(await screen.findByText(/Archived, read only/)).toBeVisible()
})

const mistake = expense('Mistake', [ama], { deleted: true })
const showDeleted = { name: 'Show deleted expenses' }

/** A group with nothing but a deleted expense. Gives back what was asked. */
const mockOnlyDeleted = () => {
  const asked: URLSearchParams[] = []
  mockGet(url, ({ searchParams }) => {
    asked.push(searchParams)
    return pageOf(searchParams.has('includeDeleted') ? [mistake] : [])
  })
  return asked
}

it('leads to the deleted expenses when nothing else is left', async () => {
  const asked = mockOnlyDeleted()
  const router = await openApp(home)
  await userEvent.click(await screen.findByRole('link', showDeleted))
  // No more than it takes to know whether there are any.
  expect(asked[1]?.get('size')).toBe('1')
  expect(router.state.location.search).toBe('?deleted=1')
  expect(await row('Mistake')).toBeVisible()

  await userEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(await screen.findByRole('link', showDeleted)).toBeVisible()

  await userEvent.click(screen.getByRole('link', showDeleted))
  await row('Mistake')
  await router.navigate(-1)
  expect(await screen.findByRole('link', showDeleted)).toBeVisible()
  expect(router.state.location.search).toBe('')
})

it('shows no way to deleted expenses when there are none', async () => {
  const asked: URLSearchParams[] = []
  mockGet(url, ({ searchParams }) => {
    asked.push(searchParams)
    return pageOf([])
  })
  await openApp(home)
  await screen.findByRole('heading', { name: 'Nothing here yet' })
  await waitFor(() => expect(asked).toHaveLength(2))
  expect(screen.queryByRole('link', showDeleted)).toBeNull()
})

it('does without it when that cannot be found out', async () => {
  mockGet(url, pageOf([]))
  let failed = false
  server.use(
    http.get('http://api.test/api/v1/groups/:groupId/expenses', (info) => {
      if (!new URL(info.request.url).searchParams.has('includeDeleted')) return
      failed = true
      return errorResponse(errors.rateLimited)
    }),
  )
  await openApp(home)
  await screen.findByRole('heading', { name: 'Nothing here yet' })
  await waitFor(() => expect(failed).toBe(true))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByRole('link', showDeleted)).toBeNull()
})

it('asks nothing about deleted ones while there are expenses', async () => {
  const asked: URLSearchParams[] = []
  mockGet(url, ({ searchParams }) => {
    asked.push(searchParams)
    return pageOf([expense('Groceries', [ama])])
  })
  await openApp(home)
  await row('Groceries')
  expect(asked).toHaveLength(1)
})

it('lets an archived group read its deleted expenses', async () => {
  mockGet('/api/v1/groups/{groupId}', { ...group, status: 'ARCHIVED' })
  mockOnlyDeleted()
  await openApp(home)
  expect(await screen.findByRole('link', showDeleted)).toBeVisible()
  expect(screen.getByText('There are no expenses in this group.')).toBeVisible()
  expect(screen.queryByText(/Nobody added/)).toBeNull()
})

it('follows the last expense being deleted, and put back', async () => {
  const groceries = expenseDetail('Groceries', {
    amount: 30000,
    paid: [[ama, 30000]],
    shares: [[ama, 30000]],
  })
  let isDeleted = false
  mockGet(url, ({ searchParams }) => {
    const all = [expense('Groceries', [ama], { deleted: isDeleted })]
    return pageOf(isDeleted && !searchParams.has('includeDeleted') ? [] : all)
  })
  mockGet('/api/v1/groups/{groupId}/expenses/{expenseId}', groceries)
  mockDelete('/api/v1/groups/{groupId}/expenses/{expenseId}', 'deleted')
  mockPost('/api/v1/groups/{groupId}/expenses/{expenseId}/restore', groceries)
  await openApp(home)
  await userEvent.click(await row('Groceries'))
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  isDeleted = true
  await userEvent.click(
    await screen.findByRole('button', { name: 'Delete expense' }),
  )
  expect(await screen.findByRole('link', showDeleted)).toBeVisible()

  isDeleted = false
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(await row('Groceries')).toBeVisible()
  expect(screen.queryByRole('link', showDeleted)).toBeNull()
})

it('offers another try when the expenses cannot be loaded', async () => {
  mockGetError(url, errors.rateLimited)
  await openApp(home)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t load the expenses',
  )
  mockGet(url, pageOf([expense('Groceries', [ama])]))
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('link', { name: /^Groceries / })).toBeVisible()
})

it('lists the expenses when the balances cannot be loaded', async () => {
  mockGetError('/api/v1/groups/{groupId}/balances', errors.rateLimited)
  mockGet(url, pageOf([expense('Groceries', [ama])]))
  await openApp(home)
  expect(await screen.findByRole('alert')).toHaveTextContent('the balances')
  expect(await screen.findByRole('link', { name: /^Groceries / })).toBeVisible()
})

it('starts again in another group', async () => {
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf([debt(kofi, ama, 5000)]),
  )
  mockGet(url, pageOf([expense('Groceries', [ama])]))
  const router = await openApp(home)
  await screen.findByRole('link', { name: /^Groceries / })
  mockGet(url, () => pageOf([]))
  await router.navigate('/groups/another')
  expect(
    await screen.findByRole('heading', { name: 'Nothing here yet' }),
  ).toBeVisible()
  expect(screen.queryByRole('link', { name: /^Groceries / })).toBeNull()
})

it('marks those with something on hold', async () => {
  mockGet(
    url,
    pageOf([
      expense('Groceries', [ama], { groupAmountOnHold: 10000 }),
      expense('Rent', [kofi], { groupAmountOnHold: 30000 }),
      expense('Gas', [ama], { groupAmountOnHold: 10000, deleted: true }),
    ]),
  )
  await openApp(home)
  expect(await row('Groceries')).toHaveTextContent('You paid, 100.00 on hold')
  expect(await row('Rent')).toHaveTextContent('Kofi paid, on hold')
  expect(await row('Gas')).not.toHaveTextContent('on hold')
})
