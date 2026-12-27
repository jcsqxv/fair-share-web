import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import {
  ama,
  balancesOf,
  debt,
  esi,
  expense,
  groceries,
  group,
  kofi,
  pageOf,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockPost } from '@/test/mockApi'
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

const title = () => screen.findByLabelText('What was it for?')
const amount = () => screen.getByLabelText('Amount')
const save = () => screen.getByRole('button', { name: 'Save expense' })
const choose = (name: string) =>
  userEvent.click(screen.getByRole('radio', { name }))

const fill = async () => {
  const router = await openApp(`${home}/expenses/new`)
  await userEvent.type(await title(), 'Groceries')
  await userEvent.type(amount(), '300')
  return router
}

it('adds an expense the person paid, split between everyone', async () => {
  const sent = mockPost(url, groceries)
  const router = await fill()
  const result = screen.getByRole('region', { name: 'What saving does' })
  expect(result).toHaveTextContent('You’ll be owedGHS 200')
  expect(result).toHaveTextContent('Kofi owes 100.00, Esi owes 100.00.')
  expect(result).toHaveTextContent('Kofi and Esi will be told.')
  await userEvent.click(save())

  expect(
    await screen.findByRole('heading', { name: 'Groceries' }),
  ).toBeVisible()
  expect(router.state.location.pathname).toBe(`${home}/expenses/groceries`)
  expect(sent.map(({ body }) => body)).toEqual([
    {
      title: 'Groceries',
      amount: 30000,
      currency: 'GHS',
      expenseDate: '2026-12-26',
      category: null,
      notes: null,
      payers: [{ userId: ama.userId }],
      splitType: 'EQUAL',
      splits: [ama, kofi, esi].map(({ userId }) => ({ userId })),
    },
  ])
})

it('takes several payments, starting from what one person paid', async () => {
  const sent = mockPost(url, groceries)
  await fill()
  await choose('Several people')
  const payments = screen.getByRole('group', {
    name: /How much did each person pay/,
  })
  const yours = within(payments).getByLabelText('You')
  expect(yours).toHaveValue('300.00')
  await userEvent.clear(yours)
  await userEvent.type(yours, '200')
  expect(payments).toHaveTextContent('GHS 100.00 left to assign')
  expect(save()).toBeDisabled()
  await userEvent.type(within(payments).getByLabelText('Kofi Mensah'), '100')
  expect(payments).toHaveTextContent('Adds up to GHS 300.00')
  await userEvent.click(save())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({
    payers: [
      { userId: ama.userId, amount: 20000 },
      { userId: kofi.userId, amount: 10000 },
    ],
  })
})

it('takes exact shares, starting from equal ones', async () => {
  const sent = mockPost(url, groceries)
  await fill()
  await choose('Exact amounts')
  const shares = screen.getByRole('group', { name: /How much of it is each/ })
  const kofis = within(shares).getByLabelText('Kofi Mensah')
  expect(kofis).toHaveValue('100.00')
  await userEvent.clear(kofis)
  await userEvent.type(kofis, '2,5')
  expect(kofis).toBeInvalid()
  expect(shares).toHaveTextContent('Kofi Mensah: Leave out commas')
  await userEvent.clear(kofis)
  const esis = within(shares).getByLabelText('Esi Boateng')
  await userEvent.clear(esis)
  await userEvent.type(esis, '200')
  await userEvent.click(save())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({
    splitType: 'EXACT',
    splits: [
      { userId: ama.userId, amount: 10000 },
      { userId: esi.userId, amount: 20000 },
    ],
  })
})

it('has nobody owing when each paid their own share', async () => {
  const sent = mockPost(url, groceries)
  await fill()
  await choose('Each paid their own share')
  expect(screen.queryByLabelText('Paid by')).toBeNull()
  expect(
    screen.getByRole('group', { name: 'What was each person’s share?' }),
  ).toBeVisible()
  expect(
    screen.getByRole('region', { name: 'What saving does' }),
  ).toHaveTextContent('Nobody owes anybody')
  await userEvent.click(save())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ eachPaidOwnShare: true })
})

it('leaves out whoever is not ticked, and takes another payer', async () => {
  const sent = mockPost(url, groceries)
  await fill()
  await userEvent.selectOptions(screen.getByLabelText('Paid by'), 'Esi Boateng')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Kofi Mensah' }))
  expect(screen.getByText('Not in it')).toBeVisible()
  expect(screen.getByText(/^Between 2 people/)).toHaveTextContent(
    'Between 2 people, GHS 150.00 each.',
  )
  await userEvent.click(save())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({
    payers: [{ userId: esi.userId }],
    splits: [{ userId: ama.userId }, { userId: esi.userId }],
  })
})

it('says that another currency is converted when saving', async () => {
  const sent = mockPost(url, groceries)
  await fill()
  await screen.findByRole('option', { name: 'USD, US Dollar' })
  await userEvent.selectOptions(screen.getByLabelText('Currency'), 'USD')
  expect(screen.getByText(/^Converted into GHS/)).toBeVisible()
  await userEvent.click(save())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ currency: 'USD', amount: 30000 })
})

it('suggests the categories the group uses', async () => {
  mockGet('/api/v1/groups/{groupId}/expenses/categories', ['Food', 'Home'])
  await openApp(`${home}/expenses/new`)
  const category = await screen.findByLabelText(/^Category/)
  await waitFor(() =>
    expect(
      [...((category as HTMLInputElement).list?.options ?? [])].map(
        ({ value }) => value,
      ),
    ).toEqual(['Food', 'Home']),
  )
})

it('points out what is missing before sending', async () => {
  const sent = mockPost(url, groceries)
  await openApp(`${home}/expenses/new`)
  await title()
  expect(save()).toBeDisabled()
  await userEvent.type(amount(), '300')
  const date = screen.getByLabelText('Date')
  await userEvent.clear(date)
  await userEvent.type(date, '2027-02-01')
  await userEvent.click(save())
  expect(await title()).toHaveAccessibleDescription('Say what it was for')
  expect(await title()).toHaveFocus()
  expect(date).toHaveAccessibleDescription('Choose today or an earlier date')
  expect(sent).toHaveLength(0)
})

it('sends once for a double click', async () => {
  let sent = 0
  server.use(
    http.post('http://api.test/api/v1/groups/:id/expenses', async () => {
      sent += 1
      await delay(50)
      return HttpResponse.json(groceries, { status: 201 })
    }),
  )
  await fill()
  await userEvent.dblClick(save())
  await screen.findByRole('heading', { name: 'Groceries' })
  expect(sent).toBe(1)
})

it('keeps the key after a dropped connection, even if the form changes', async () => {
  const lost = mockPost(url, 'no connection')
  await fill()
  await userEvent.click(save())
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'It won’t be added twice',
  )
  const sent = mockPost(url, groceries)
  await userEvent.type(await title(), ' and soap')
  await userEvent.click(save())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(lost).toHaveLength(1)
  expect(lost[0]?.key).toMatch(/^[\da-f-]{36}$/)
  expect(sent[0]?.key).toBe(lost[0]?.key)
})

it('says when an earlier version was saved, and can add this one too', async () => {
  const refused = mockPost(url, errors.keyReused)
  await fill()
  await userEvent.click(save())
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('An earlier version of this was saved')
  expect(
    within(alert).getByRole('link', { name: 'See the expenses' }),
  ).toHaveAttribute('href', home)
  const sent = mockPost(url, groceries)
  await userEvent.click(
    within(alert).getByRole('button', { name: 'Add this one too' }),
  )
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.key).not.toBe(refused[0]?.key)
})

it.each([
  ['the exchange rate is missing', errors.unavailable, 'nothing was saved'],
  ['there are too many requests', errors.rateLimited, 'Try again in 12'],
  ['the group was archived', errors.archived, 'This group has been archived'],
])('keeps the form when %s', async (_, error, text) => {
  mockPost(url, error)
  await fill()
  await userEvent.click(save())
  expect(await screen.findByRole('alert')).toHaveTextContent(text)
  expect(await title()).toHaveValue('Groceries')
  expect(save()).toBeEnabled()
})

it('puts the API’s complaint about a field beside it', async () => {
  mockPost(url, {
    status: 400,
    code: 'VALIDATION_ERROR',
    message: 'Validation failed',
    details: [{ field: 'expenseDate', message: 'is not valid' }],
  })
  await fill()
  await userEvent.click(save())
  await waitFor(() =>
    expect(screen.getByLabelText('Date')).toHaveAccessibleDescription(
      'is not valid',
    ),
  )
})

it('shows the new expense and balance in a group that was open', async () => {
  mockPost(url, groceries)
  const router = await openApp(home)
  await screen.findByRole('heading', { name: 'Nothing here yet' })
  await router.navigate(`${home}/expenses/new`)
  await userEvent.type(await title(), 'Groceries')
  await userEvent.type(amount(), '300')
  mockGet(url, pageOf([expense('Groceries', [ama])]))
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf([debt(kofi, ama, 10000)]),
  )
  await userEvent.click(save())
  await screen.findByRole('heading', { name: 'Groceries' })
  await router.navigate(home)
  expect(await screen.findByRole('link', { name: /^Groceries / })).toBeVisible()
  expect(await screen.findByText('You are owed')).toBeVisible()
})

it('has no form in an archived group', async () => {
  mockGet('/api/v1/groups/{groupId}', { ...group, status: 'ARCHIVED' })
  await openApp(`${home}/expenses/new`)
  expect(
    await screen.findByText(/archived, so nothing can be added/),
  ).toBeVisible()
  expect(screen.queryByLabelText('What was it for?')).toBeNull()
})
