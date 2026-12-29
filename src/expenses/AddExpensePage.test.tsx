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
import { mockDelete, mockGet, mockPost } from '@/test/mockApi'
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

const title = () => screen.findByLabelText('What for?')
const amount = () => screen.getByLabelText('How much?')
const save = () => screen.getByRole('button', { name: 'Save expense' })
/** The button of a row, which says what it's set to. */
const row = (label: string) =>
  screen.getByRole('button', { name: new RegExp(`^${label} `) })
const open = (label: string) => userEvent.click(row(label))
const result = () => screen.getByRole('region', { name: 'What saving does' })
const choose = (name: string) =>
  userEvent.click(screen.getByRole('radio', { name }))

const fill = async (total = '300') => {
  const router = await openApp(`${home}/expenses/new`)
  await userEvent.type(await title(), 'Groceries')
  await userEvent.type(amount(), total)
  return router
}

it('adds an expense the person paid, split between everyone', async () => {
  const sent = mockPost(url, groceries)
  const router = await fill()
  expect(result()).toHaveTextContent(/You’ll be owed\s?GHS\s200/)
  expect(result()).toHaveTextContent(/your share is GHS\s100\.00/)
  expect(row('Paid by')).toHaveAccessibleName('Paid by You')
  expect(row('Shared by')).toHaveAccessibleName('Shared by All 3, equally')
  expect(row('Date')).toHaveAccessibleName('Date Today')
  expect(row('Photos')).toHaveAccessibleName('Photos None')
  await userEvent.click(save())

  expect(await screen.findByText('Groceries added')).toBeVisible()
  expect(router.state.location.pathname).toBe(home)
  expect(sent.map(({ body }) => body)).toEqual([
    {
      title: 'Groceries',
      amount: 30000,
      currency: 'GHS',
      expenseDate: '2026-12-26',
      category: 'Other',
      notes: null,
      payers: [{ userId: ama.userId }],
      splitType: 'EQUAL',
      splits: [ama, kofi, esi].map(({ userId }) => ({ userId })),
    },
  ])
})

it('shares the rest between whoever has nothing typed', async () => {
  const sent = mockPost(url, groceries)
  await fill('100.00')
  expect(row('Shared by')).toHaveAttribute('aria-expanded', 'false')
  await open('Shared by')
  expect(row('Shared by')).toHaveAttribute('aria-expanded', 'true')
  expect(
    screen.getAllByRole('group', { name: 'Shared by' })[0],
  ).toHaveAccessibleDescription('Who it was for. It doesn’t matter who paid.')
  await choose('Exact amounts')
  expect(
    screen.getByRole('group', { name: 'Each person’s share' }),
  ).toHaveAccessibleDescription(
    'Type each person’s share. Together they make the total.',
  )
  const shares = within(
    screen.getByRole('group', { name: 'Each person’s share' }),
  )
  await userEvent.type(shares.getByRole('textbox', { name: 'You' }), '50.00')
  expect(shares.getByRole('textbox', { name: 'Kofi' })).toHaveAttribute(
    'placeholder',
    '25.00',
  )
  expect(shares.getByRole('textbox', { name: 'Esi' })).toHaveAttribute(
    'placeholder',
    '25.00',
  )
  expect(screen.getByText(/^All 100.00 shared/)).toHaveTextContent(
    'All 100.00 shared. Kofi and Esi share the rest',
  )
  await userEvent.click(save())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({
    splitType: 'EXACT',
    splits: [
      { userId: ama.userId, amount: 5000 },
      { userId: kofi.userId, amount: 2500 },
      { userId: esi.userId, amount: 2500 },
    ],
  })
})

it('adds up an empty amount, until one is typed', async () => {
  await openApp(`${home}/expenses/new`)
  await title()
  await open('Shared by')
  await choose('Exact amounts')
  await userEvent.type(screen.getByRole('textbox', { name: 'You' }), '20')
  await userEvent.type(screen.getByRole('textbox', { name: 'Kofi' }), '35.50')
  expect(amount()).toHaveValue('')
  expect(amount()).toHaveAttribute('placeholder', '55.50')
  expect(amount()).toHaveAccessibleDescription('Added up from the shares')
  await userEvent.type(amount(), '60')
  expect(amount()).toHaveAccessibleDescription(
    /^Up to GHS\s10,000,000,000\.00$/,
  )
  expect(screen.getByRole('textbox', { name: 'Esi' })).toHaveAttribute(
    'placeholder',
    '4.50',
  )
})

it('takes several payments, and says what is left until they add up', async () => {
  const sent = mockPost(url, groceries)
  await fill()
  await open('Paid by')
  await choose('Several people')
  const type = async (name: string, text: string) => {
    await userEvent.clear(screen.getByRole('textbox', { name: name }))
    await userEvent.type(screen.getByRole('textbox', { name: name }), text)
  }
  await type('You', '200')
  await type('Kofi', '80')
  await type('Esi', '0')
  expect(
    screen.getByRole('textbox', { name: 'Kofi' }),
  ).toHaveAccessibleDescription('20.00 left')
  expect(result()).toHaveTextContent('Paid by: 20.00 left.')
  await userEvent.click(save())
  expect(screen.getByRole('radio', { name: 'You' })).toHaveFocus()
  expect(sent).toHaveLength(0)

  await type('Kofi', '100')
  expect(row('Paid by')).toHaveAccessibleName('Paid by You and Kofi')
  expect(row('Paid by')).toHaveAttribute('aria-expanded', 'true')
  await userEvent.click(save())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({
    payers: [
      { userId: ama.userId, amount: 20000 },
      { userId: kofi.userId, amount: 10000 },
    ],
  })
})

it('opens the split when a new amount no longer fits it', async () => {
  await fill('100')
  await open('Shared by')
  await choose('Exact amounts')
  for (const [name, text] of [
    ['You', '50'],
    ['Kofi', '50'],
    ['Esi', '0'],
  ] as const) {
    await userEvent.type(screen.getByRole('textbox', { name: name }), text)
  }
  await open('Shared by')
  expect(row('Shared by')).toHaveAttribute('aria-expanded', 'false')
  await userEvent.type(amount(), '0')
  expect(row('Shared by')).toHaveAttribute('aria-expanded', 'true')
  expect(
    screen.getByRole('textbox', { name: 'You' }),
  ).toHaveAccessibleDescription('900.00 left')
  expect(screen.getByRole('textbox', { name: 'You' })).toHaveValue('50')
})

it('leaves out whoever is not ticked, and takes another payer', async () => {
  const sent = mockPost(url, groceries)
  await fill()
  await open('Paid by')
  await choose('Esi')
  await open('Shared by')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Kofi' }))
  expect(row('Shared by')).toHaveAccessibleName('Shared by 2 of 3, equally')
  expect(result()).toHaveTextContent(/You’ll owe Esi\s?GHS\s150/)
  await userEvent.click(save())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({
    payers: [{ userId: esi.userId }],
    splits: [{ userId: ama.userId }, { userId: esi.userId }],
  })
  await waitFor(() => expect(screen.queryByLabelText('What for?')).toBeNull())
})

it('keeps out whoever was not ticked when amounts are typed instead', async () => {
  await fill()
  await open('Shared by')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Kofi' }))
  await choose('Exact amounts')
  expect(screen.getByRole('textbox', { name: 'Kofi' })).toHaveValue('0')
  expect(screen.getByRole('textbox', { name: 'Esi' })).toHaveAttribute(
    'placeholder',
    '150.00',
  )
})

it('finds people by name in a large group', async () => {
  const many = Array.from({ length: 9 }, (_, index) => ({
    ...esi,
    userId: `person-${index}`,
    displayName: `Person ${index}`,
  }))
  mockGet('/api/v1/groups/{groupId}', {
    ...group,
    activeMembers: [ama, kofi, ...many],
  })
  const sent = mockPost(url, groceries)
  await fill()
  await open('Paid by')
  await userEvent.type(screen.getByRole('searchbox'), 'mensah')
  await userEvent.click(screen.getByRole('radio', { name: 'Kofi Mensah' }))
  expect(row('Paid by')).toHaveAccessibleName('Paid by Kofi')
  await open('Paid by')

  await open('Shared by')
  await userEvent.click(screen.getByRole('button', { name: 'None' }))
  expect(screen.getByText('Choose at least one person')).toBeVisible()
  // The buttons for how, then the people.
  const split = within(screen.getAllByRole('group', { name: 'Shared by' })[1]!)
  await userEvent.type(split.getByRole('searchbox'), '3')
  await userEvent.click(split.getByRole('checkbox', { name: 'Person 3' }))
  await userEvent.click(save())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({
    payers: [{ userId: kofi.userId }],
    splits: [{ userId: 'person-3' }],
  })
})

it('stops an amount at the largest one, and lets it be lowered', async () => {
  await fill('10000000000')
  await userEvent.type(amount(), '0')
  expect(amount()).toHaveValue('10,000,000,000')
  expect(amount()).toHaveAccessibleDescription(
    /You can’t enter more than GHS\s10,000,000,000\.00/,
  )
  await userEvent.type(amount(), '{Backspace}')
  expect(amount()).toHaveValue('1,000,000,000')
  expect(amount()).toHaveAccessibleDescription(/^Up to/)
})

it('keeps an amount that another currency makes too large', async () => {
  const sent = mockPost(url, groceries)
  await fill('10000000000')
  await screen.findByRole('option', { name: /^KWD/ })
  await userEvent.selectOptions(screen.getByLabelText('Currency'), 'KWD')
  expect(amount()).toHaveValue('10,000,000,000')
  expect(amount()).toBeInvalid()
  expect(amount()).toHaveAccessibleDescription(
    /^Enter at most KWD\s1,000,000,000\.000$/,
  )
  expect(result()).toHaveTextContent('Too large')
  await userEvent.click(save())
  expect(amount()).toHaveFocus()
  expect(sent).toHaveLength(0)
  await userEvent.type(amount(), '{Backspace}')
  expect(amount()).toBeValid()
})

it('corrects an amount on leaving it, not while typing', async () => {
  await fill('12.345')
  expect(amount()).toBeValid()
  await userEvent.tab()
  expect(amount()).toHaveAccessibleDescription('GHS has at most 2 decimals')
  await userEvent.type(amount(), '{Backspace}')
  expect(amount()).toBeValid()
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

it('offers the categories the group uses, besides the usual ones', async () => {
  const sent = mockPost(url, groceries)
  mockGet('/api/v1/groups/{groupId}/expenses/categories', ['Food', 'Pets'])
  await fill()
  await open('Category')
  await userEvent.click(await screen.findByRole('radio', { name: 'Pets' }))
  expect(row('Category')).toHaveAccessibleName('Category Pets')
  expect(screen.getAllByRole('radio', { name: 'Food' })).toHaveLength(1)
  await userEvent.click(save())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ category: 'Pets' })
})

it('points out what is missing before sending, and opens its row', async () => {
  const sent = mockPost(url, groceries)
  await openApp(`${home}/expenses/new`)
  await title()
  await open('Date')
  const date = screen.getByLabelText('Date')
  await userEvent.clear(date)
  await userEvent.type(date, '2027-02-01')
  await open('Date')
  await userEvent.click(save())
  expect(amount()).toHaveAccessibleDescription('Enter an amount')
  expect(amount()).toHaveFocus()
  expect(await title()).toHaveAccessibleDescription('Say what it was for')
  expect(row('Date')).toHaveAttribute('aria-expanded', 'true')
  expect(date).toHaveAccessibleDescription('Choose today or an earlier date')
  await userEvent.type(await title(), 'Taxi')
  expect(await title()).toBeValid()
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
  await screen.findByText('Groceries added')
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
  const added = await screen.findByRole('link', { name: /^Groceries / })
  expect(added.closest('li')).toHaveClass('lit-up')
  expect(await screen.findByText('You are owed')).toBeVisible()
})

it('takes the new expense back', async () => {
  mockPost(url, groceries)
  const deleted = mockDelete(`${url}/{expenseId}`, 'deleted')
  await fill()
  mockGet(url, pageOf([expense('Groceries', [ama])]))
  await userEvent.click(save())
  await screen.findByRole('link', { name: /^Groceries / })
  // The page has the focus, and this is the first thing on it.
  expect(screen.getByRole('main')).toHaveFocus()
  await userEvent.tab()
  expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus()
  mockGet(url, pageOf([]))
  await userEvent.keyboard('{Enter}')
  expect(
    await screen.findByRole('heading', { name: 'Nothing here yet' }),
  ).toBeVisible()
  expect(deleted.map(({ path }) => path)).toEqual([
    `/api/v1/groups/${group.id}/expenses/groceries`,
  ])
  expect(screen.queryByText('Groceries added')).toBeNull()
  expect(screen.getByRole('main')).toHaveFocus()
})

it('says so when the new expense can’t be taken back', async () => {
  mockPost(url, groceries)
  mockDelete(`${url}/{expenseId}`, errors.formerMember)
  await fill()
  mockGet(url, pageOf([expense('Groceries', [ama])]))
  await userEvent.click(save())
  await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'That couldn’t be undone, so it stays as it is.',
  )
  expect(await screen.findByRole('link', { name: /^Groceries / })).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('alert')).toBeNull()
})

it('has no form in an archived group', async () => {
  mockGet('/api/v1/groups/{groupId}', { ...group, status: 'ARCHIVED' })
  await openApp(`${home}/expenses/new`)
  expect(
    await screen.findByText(/archived, so nothing can be added/),
  ).toBeVisible()
  expect(screen.queryByLabelText('What for?')).toBeNull()
})
