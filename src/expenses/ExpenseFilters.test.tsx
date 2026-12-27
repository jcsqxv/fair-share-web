import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import { ama, esi, expense, group, kofi, pageOf, yaw } from '@/test/data'
import { mockGet } from '@/test/mockApi'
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

it('asks for the newest first, and nothing else', async () => {
  await openApp(home)
  await screen.findByRole('link', { name: /^Rent / })
  expect(asked).toEqual(['page=0&sort=expenseDate,desc'])
})

it('filters by payer, and keeps it in the address', async () => {
  const router = await openApp(home)
  await openFilters()
  const payer = screen.getByRole('combobox', { name: 'Paid by' })
  await within(payer).findByRole('option', { name: 'Kofi Mensah' })
  expect(
    within(payer)
      .getAllByRole('option')
      .map((option) => option.textContent),
  ).toEqual(['Anyone', 'You', 'Kofi Mensah', 'Esi Boateng', 'Yaw Darko (left)'])

  await userEvent.selectOptions(payer, 'Kofi Mensah')
  await waitFor(() => expect(asked.at(-1)).toContain(`payerId=${kofi.userId}`))
  expect(router.state.location.search).toBe(`?payer=${kofi.userId}`)
  expect(screen.getByRole('button', { name: 'Filters, 1 on' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
})

it('starts from the filters in the address', async () => {
  await openApp(
    `${home}?payer=${esi.userId}&from=2026-12-01&deleted=1&sort=name`,
  )
  await screen.findByRole('link', { name: /^Rent / })
  await waitFor(() => expect(asked).toHaveLength(1))
  for (const part of [
    `payerId=${esi.userId}`,
    'fromDate=2026-12-01',
    'includeDeleted=true',
    'sort=title,asc',
  ]) {
    expect(asked[0]).toContain(part)
  }
  expect(screen.getByRole('button', { name: 'Filters, 3 on' })).toBeVisible()
  expect(screen.getByRole('combobox', { name: 'Sort expenses' })).toHaveValue(
    'name',
  )
})

it('ignores a payer who was never in the group', async () => {
  await openApp(`${home}?payer=99999999-9999-4999-8999-999999999999`)
  expect(await screen.findByRole('button', { name: 'Filter' })).toBeVisible()
  await waitFor(() => expect(asked.at(-1)).not.toContain('payerId'))
})

it('puts the date in each row when not sorted by day', async () => {
  await openApp(home)
  await userEvent.selectOptions(
    await screen.findByRole('combobox', { name: 'Sort expenses' }),
    'Largest first',
  )
  await waitFor(() => expect(asked.at(-1)).toContain('sort=groupAmount,desc'))
  expect(
    screen.getAllByRole('heading', { level: 3 }).map((one) => one.textContent),
  ).toEqual(['Largest first'])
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
  const from = screen.getByLabelText('From')
  // What a browser gives while the year 2026 is being typed.
  fireEvent.change(from, { target: { value: '0002-12-01' } })
  expect(from).toHaveValue('0002-12-01')
  expect(router.state.location.search).toBe('')
  fireEvent.change(from, { target: { value: '2026-12-01' } })
  await waitFor(() => expect(asked.at(-1)).toContain('fromDate=2026-12-01'))
})

it('explains dates that are the wrong way round', async () => {
  await openApp(`${home}?from=2026-12-20&to=2026-12-01`)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Filters, 2 on' }),
  )
  expect(screen.getByLabelText('To')).toHaveAccessibleDescription(
    'This is before the first date',
  )
})

it('says when nothing matches, and clears the filters but not the order', async () => {
  const router = await openApp(`${home}?payer=${yaw.userId}&sort=name`)
  expect(
    await screen.findByRole('heading', { name: 'No expenses match' }),
  ).toBeVisible()
  expect(screen.getByText('0 expenses match')).toHaveRole('status')
  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(await screen.findByRole('link', { name: /^Rent / })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Filter' })).toHaveFocus()
  expect(router.state.location.search).toBe('?sort=name')
})

it('says how many match', async () => {
  await openApp(`${home}?payer=${esi.userId}`)
  expect(await screen.findByText('2 expenses match')).toBeVisible()
})

it('goes back past the filters in one step', async () => {
  const router = await openApp('/')
  await router.navigate(home)
  await openFilters()
  await userEvent.click(
    screen.getByRole('checkbox', { name: 'Show deleted ones too' }),
  )
  await waitFor(() => expect(router.state.location.search).toBe('?deleted=1'))
  await router.navigate(-1)
  await waitFor(() => expect(router.state.location.pathname).toBe('/'))
})

it('filters by the categories the group uses', async () => {
  mockGet('/api/v1/groups/{groupId}/expenses/categories', ['Food', 'Home'])
  const router = await openApp(home)
  await openFilters()
  const category = await screen.findByRole('combobox', { name: 'Category' })
  expect(
    within(category)
      .getAllByRole('option')
      .map((option) => option.textContent),
  ).toEqual(['Any', 'Food', 'Home'])
  await userEvent.selectOptions(category, 'Food')
  await waitFor(() => expect(asked.at(-1)).toContain('category=Food'))
  expect(router.state.location.search).toBe('?category=Food')
})

it.each([
  ['food', ['Any', 'Food']],
  ['Travel', ['Any', 'Food', 'Travel']],
])('shows the category %s from the address', async (category, options) => {
  mockGet('/api/v1/groups/{groupId}/expenses/categories', ['Food'])
  await openApp(`${home}?category=${category}`)
  await openFilters()
  await screen.findByRole('option', { name: 'Food' })
  const select = screen.getByRole<HTMLSelectElement>('combobox', {
    name: 'Category',
  })
  expect([...select.options].map(({ text }) => text)).toEqual(options)
  expect(select.selectedOptions[0]).toHaveTextContent(options.at(-1)!)
})

it('has no category to choose when the group uses none', async () => {
  await openApp(home)
  await openFilters()
  await screen.findByRole('option', { name: 'Kofi Mensah' })
  expect(screen.queryByRole('combobox', { name: 'Category' })).toBeNull()
})
