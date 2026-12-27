import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import {
  ama,
  esi,
  expense,
  group,
  kofi,
  pageOf,
  recurring,
  yaw,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/expenses'
const home = `/groups/${group.id}`

let asked: string[]

beforeEach(() => {
  asked = []
  mockGroup()
  mockGet(url, ({ searchParams }) => {
    asked.push(decodeURIComponent(searchParams.toString()))
    return pageOf(
      searchParams.get('payerId') === yaw.userId
        ? []
        : [
            expense('Rent', [esi], { groupAmount: 90000 }),
            expense('Groceries', [ama], { expenseDate: '2025-12-01' }),
          ],
    )
  })
})

const openFilters = async () =>
  userEvent.click(await screen.findByRole('button', { name: /^Filter/ }))

const options = (label: string) =>
  within(screen.getByRole('group', { name: label }))
const optionsOf = (label: string) =>
  options(label)
    .getAllByRole('button')
    .map((button) => button.textContent)
const chosenIn = (label: string) =>
  options(label).getByRole('button', { pressed: true }).textContent
const choose = (label: string, name: string) =>
  userEvent.click(options(label).getByRole('button', { name }))
const searchBox = () =>
  screen.getByRole('searchbox', { name: 'Search expenses or people' })

it('asks for the newest first, and nothing else', async () => {
  await openApp(home)
  await screen.findByRole('link', { name: /^Rent / })
  expect(asked).toEqual(['page=0&sort=expenseDate,desc'])
})

it('filters by payer, and keeps it in the address', async () => {
  const router = await openApp(home)
  await openFilters()
  await options('Paid by').findByRole('button', { name: 'Kofi Mensah' })
  expect(optionsOf('Paid by')).toEqual([
    'Anyone',
    'You',
    'Kofi Mensah',
    'Esi Boateng',
    'Yaw Darko (left)',
  ])

  await choose('Paid by', 'Kofi Mensah')
  await waitFor(() => expect(asked.at(-1)).toContain(`payerId=${kofi.userId}`))
  expect(router.state.location.search).toBe(`?payer=${kofi.userId}`)
  expect(
    screen.getByRole('button', { name: 'Filter and sort, 1 on' }),
  ).toHaveAttribute('aria-expanded', 'true')
})

it('starts from the filters in the address', async () => {
  await openApp(
    `${home}?payer=${esi.userId}&from=2026-12-01&deleted=1&sort=largest`,
  )
  await screen.findByRole('link', { name: /^Rent / })
  await waitFor(() => expect(asked).toHaveLength(1))
  for (const part of [
    `payerId=${esi.userId}`,
    'fromDate=2026-12-01',
    'includeDeleted=true',
    'sort=groupAmount,desc',
  ]) {
    expect(asked[0]).toContain(part)
  }
  // Four, with the order.
  await userEvent.click(
    screen.getByRole('button', { name: 'Filter and sort, 4 on' }),
  )
  expect(chosenIn('Order')).toBe('Largest')
  expect(chosenIn('Date')).toBe('Choose dates')
  expect(screen.getByLabelText('From')).toHaveValue('2026-12-01')
})

it('ignores a payer who was never in the group', async () => {
  await openApp(`${home}?payer=99999999-9999-4999-8999-999999999999`)
  expect(
    await screen.findByRole('button', { name: 'Filter and sort' }),
  ).toBeVisible()
  await waitFor(() => expect(asked.at(-1)).not.toContain('payerId'))
})

it('puts the date in each row when not sorted by day', async () => {
  await openApp(home)
  await openFilters()
  await choose('Order', 'Largest')
  await waitFor(() => expect(asked.at(-1)).toContain('sort=groupAmount,desc'))
  expect(
    screen.getAllByRole('heading', { level: 3 }).map((one) => one.textContent),
  ).toEqual(['Largest'])
  expect(
    screen.getByRole('link', { name: /^Groceries / }).closest('li'),
  ).toHaveTextContent('You paid. 1 December 2025 300.00')
})

it('sorts by the oldest day, still under a heading for each', async () => {
  await openApp(`${home}?sort=oldest`)
  await screen.findByRole('link', { name: /^Rent / })
  expect(asked[0]).toContain('sort=expenseDate,asc')
  expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2)
})

it('waits for a whole date before asking', async () => {
  const router = await openApp(home)
  await openFilters()
  await choose('Date', 'Choose dates')
  const from = screen.getByLabelText('From')
  // What a browser gives while the year 2026 is being typed.
  fireEvent.change(from, { target: { value: '0002-12-01' } })
  expect(from).toHaveValue('0002-12-01')
  expect(router.state.location.search).toBe('?when=dates')
  fireEvent.change(from, { target: { value: '2026-12-01' } })
  await waitFor(() => expect(asked.at(-1)).toContain('fromDate=2026-12-01'))
})

it('explains dates that are the wrong way round', async () => {
  await openApp(`${home}?from=2026-12-20&to=2026-12-01`)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Filter and sort, 1 on' }),
  )
  expect(screen.getByLabelText('To')).toHaveAccessibleDescription(
    'This is before the first date',
  )
})

it('says when nothing matches, and clears the search, filters and order', async () => {
  const router = await openApp(`${home}?q=rent&payer=${yaw.userId}&sort=oldest`)
  expect(await screen.findByText('No expenses match “rent”')).toHaveRole(
    'status',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(await screen.findByRole('link', { name: /^Rent / })).toBeVisible()
  expect(searchBox()).toHaveFocus()
  expect(searchBox()).toHaveValue('')
  expect(router.state.location.search).toBe('')
})

it('says how many match', async () => {
  await openApp(`${home}?payer=${esi.userId}`)
  expect(await screen.findByText('2 expenses match')).toBeVisible()
})

it('goes back past the filters in one step', async () => {
  const router = await openApp('/')
  await router.navigate(home)
  await openFilters()
  await choose('Deleted ones', 'Show')
  await waitFor(() => expect(router.state.location.search).toBe('?deleted=1'))
  await router.navigate(-1)
  await waitFor(() => expect(router.state.location.pathname).toBe('/'))
})

it('filters by the categories the group uses', async () => {
  mockGet('/api/v1/groups/{groupId}/expenses/categories', ['Food', 'Home'])
  const router = await openApp(home)
  await openFilters()
  await screen.findByRole('group', { name: 'Category' })
  expect(optionsOf('Category')).toEqual(['Any', 'Food', 'Home'])
  await choose('Category', 'Food')
  await waitFor(() => expect(asked.at(-1)).toContain('category=Food'))
  expect(router.state.location.search).toBe('?category=Food')
})

it.each([
  ['food', ['Any', 'Food']],
  ['Travel', ['Any', 'Food', 'Travel']],
])('shows the category %s from the address', async (category, names) => {
  mockGet('/api/v1/groups/{groupId}/expenses/categories', ['Food'])
  await openApp(`${home}?category=${category}`)
  await openFilters()
  await screen.findByRole('button', { name: 'Food' })
  expect(optionsOf('Category')).toEqual(names)
  expect(chosenIn('Category')).toBe(names.at(-1))
})

it('has no category to choose when the group uses none', async () => {
  await openApp(home)
  await openFilters()
  await screen.findByRole('button', { name: 'Kofi Mensah' })
  expect(screen.queryByRole('group', { name: 'Category' })).toBeNull()
})

it('searches once typing pauses, together with the filters', async () => {
  mockGet('/api/v1/groups/{groupId}/recurring-expenses', pageOf([recurring]))
  const router = await openApp(`${home}?payer=${esi.userId}`)
  await screen.findByRole('link', { name: /^Rent Esi/ })
  const before = asked.length
  await userEvent.type(searchBox(), 'gro ')
  await waitFor(() => expect(asked.at(-1)).toContain('q=gro'))
  expect(asked).toHaveLength(before + 1)
  expect(asked.at(-1)).toContain(`payerId=${esi.userId}`)
  expect(searchBox()).toHaveValue('gro ')
  expect(new URLSearchParams(router.state.location.search).get('q')).toBe('gro')
  // The one that repeats doesn't have it.
  expect(await screen.findByText('2 expenses match')).toHaveRole('status')
})

it('keeps what is listed when a search fails', async () => {
  await openApp(home)
  await screen.findByRole('link', { name: /^Rent / })
  mockGetError(url, errors.rateLimited)
  await userEvent.type(searchBox(), 'x')
  expect(await screen.findByRole('alert')).toHaveTextContent(/from before/)
  expect(screen.getByRole('link', { name: /^Rent / })).toBeVisible()
})

it('asks for the days of this month and the last', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 15, 12) })
  await openApp(home)
  await openFilters()
  await choose('Date', 'This month')
  await waitFor(() =>
    expect(asked.at(-1)).toContain('fromDate=2026-01-01&toDate=2026-01-31'),
  )
  await choose('Date', 'Last month')
  await waitFor(() =>
    expect(asked.at(-1)).toContain('fromDate=2025-12-01&toDate=2025-12-31'),
  )
  vi.useRealTimers()
})
