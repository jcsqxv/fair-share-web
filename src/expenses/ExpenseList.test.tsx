import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import {
  ama,
  balancesOf,
  debt,
  esi,
  expense,
  group,
  kofi,
  pageOf,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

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
  (await screen.findByRole('link', { name: title })).closest('li')!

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
  expect(groceries).toHaveTextContent('You paid.300.00You 100.00Others 200.00')
  expect(
    within(groceries).getByRole('link', { name: 'Groceries' }),
  ).toHaveAttribute('href', `${home}/expenses/groceries`)
  expect(await row('Electricity')).toHaveTextContent(
    'Kofi Mensah and Esi Boateng paid.120.00You 40.00Others 80.00',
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
    'Esi Boateng paid. Was USD 15.00.168.00You 56.00Others 112.00',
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
  expect(await row('One pesewa')).toHaveTextContent('You 0.00Others 0.01')
  expect(await row('Taxi')).toHaveTextContent('Not split with you')
})

it('leaves out the others when all of it is the person’s', async () => {
  mockGet(url, pageOf([expense('Haircut', [kofi], { yourGroupShare: 30000 })]))
  await openApp(home)
  const haircut = await row('Haircut')
  expect(haircut).toHaveTextContent('You 300.00')
  expect(haircut).not.toHaveTextContent('Others')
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
  expect(await row('Rent')).toHaveTextContent('Esi Boateng paid. Recurring.')
  const mistake = await row('Mistake')
  expect(mistake).toHaveTextContent('Deleted, doesn’t count')
  expect(mistake).not.toHaveTextContent('Others')
})

it('loads more a page at a time', async () => {
  const many = Array.from({ length: 21 }, (_, n) => expense(`No ${n}`, [kofi]))
  mockGet(url, ({ searchParams }) =>
    pageOf(many, Number(searchParams.get('page') ?? 0)),
  )
  await openApp(home)
  expect(await screen.findByText('20 of 21')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
  expect(await screen.findByRole('link', { name: 'No 20' })).toBeVisible()
  expect(screen.getByText('21 expenses')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
  // The same day goes on, instead of starting again.
  expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(1)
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
  expect(screen.getByRole('link', { name: 'No 0' })).toBeVisible()
})

it('invites the first expense', async () => {
  await openApp(home)
  expect(
    await screen.findByRole('heading', { name: 'Nothing here yet' }),
  ).toBeVisible()
  expect(screen.getByRole('link', { name: 'Add an expense' })).toHaveAttribute(
    'href',
    `${home}/expenses/new`,
  )
})

it('offers nothing to add in an archived group', async () => {
  mockGet('/api/v1/groups/{groupId}', { ...group, status: 'ARCHIVED' })
  await openApp(home)
  await screen.findByRole('heading', { name: 'Nothing here yet' })
  expect(screen.queryByRole('link', { name: 'Add an expense' })).toBeNull()
  expect(await screen.findByText(/until an admin reactivates it/)).toBeVisible()
})

it('offers another try when the expenses cannot be loaded', async () => {
  mockGetError(url, errors.rateLimited)
  await openApp(home)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t load the expenses',
  )
  mockGet(url, pageOf([expense('Groceries', [ama])]))
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('link', { name: 'Groceries' })).toBeVisible()
})

it('lists the expenses when the balances cannot be loaded', async () => {
  mockGetError('/api/v1/groups/{groupId}/balances', errors.rateLimited)
  mockGet(url, pageOf([expense('Groceries', [ama])]))
  await openApp(home)
  expect(await screen.findByRole('alert')).toHaveTextContent('the balances')
  expect(await screen.findByRole('link', { name: 'Groceries' })).toBeVisible()
})

it('starts again in another group', async () => {
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf([debt(kofi, ama, 5000)]),
  )
  mockGet(url, pageOf([expense('Groceries', [ama])]))
  const router = await openApp(home)
  await screen.findByRole('link', { name: 'Groceries' })
  mockGet(url, () => pageOf([]))
  await router.navigate('/groups/another')
  expect(
    await screen.findByRole('heading', { name: 'Nothing here yet' }),
  ).toBeVisible()
  expect(screen.queryByRole('link', { name: 'Groceries' })).toBeNull()
})
