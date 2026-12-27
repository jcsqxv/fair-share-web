import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { ama, esi, expense, group, kofi, pageOf, recurring } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/recurring-expenses'
const expenses = '/api/v1/groups/{groupId}/expenses'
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

const row = (label: string) =>
  screen.getByRole('button', { name: new RegExp(`^${label} `) })
const save = () =>
  userEvent.click(screen.getByRole('button', { name: 'Save expense' }))
const setDate = async (label: string, date: string) => {
  const field = screen.getByLabelText(label)
  await userEvent.clear(field)
  await userEvent.type(field, date)
}

const fill = async (often: string) => {
  const router = await openApp(`${home}/expenses/new`)
  await userEvent.type(await screen.findByLabelText('What for?'), 'Rent')
  await userEvent.type(screen.getByLabelText('How much?'), '2400')
  expect(row('Recurring')).toHaveAccessibleName('Recurring Never')
  await userEvent.click(row('Recurring'))
  await userEvent.click(screen.getByRole('radio', { name: often }))
  return router
}

const monthly = {
  title: 'Rent',
  amount: 240000,
  currency: 'GHS',
  category: 'Other',
  notes: null,
  payers: [{ userId: ama.userId }],
  splitType: 'EQUAL',
  splits: [
    { userId: ama.userId },
    { userId: kofi.userId },
    { userId: esi.userId },
  ],
  frequency: 'MONTHLY',
  dayOfMonth: 26,
  startDate: '2026-12-26',
  endDate: null,
}

it('sets up a recurring expense instead of adding one', async () => {
  const sent = mockPost(url, ['no connection', recurring])
  const added = mockPost(expenses, 'no connection')
  const router = await fill('Every month')
  await save()
  await screen.findByRole('alert')
  await save()
  expect(
    await screen.findByText('Rent added. Next on 1 January 2027'),
  ).toBeVisible()
  // The API can stop it, but not take it back.
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
  expect(router.state.location.pathname).toBe(home)
  expect(added).toHaveLength(0)
  expect(sent.map(({ body }) => body)).toEqual([monthly, monthly])
  expect(sent[0]?.key).toBeTruthy()
  expect(sent[1]?.key).toBe(sent[0]?.key)
})

it('says when the first one comes, and that photos come later', async () => {
  await fill('Every month')
  expect(row('Recurring')).toHaveAccessibleName(
    'Recurring Every month on the 26th',
  )
  expect(screen.getByText(/^The first one is for today/)).toBeVisible()
  await userEvent.click(row('Photos'))
  expect(screen.getByText(/^Each expense gets its own photos/)).toBeVisible()
  await userEvent.click(row('Date'))
  await setDate('Date', '2027-01-01')
  expect(screen.getByText(/^The first one is added/)).toHaveTextContent(
    'The first one is added on 1 January 2027.',
  )
})

it('stops after the last day, if there is one', async () => {
  const sent = mockPost(url, recurring)
  await fill('Every month')
  await setDate('Stop after, optional', '2027-06-30')
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toEqual({ ...monthly, endDate: '2027-06-30' })
})

it('opens the same form at its old address', async () => {
  const router = await openApp(`${home}/recurring-expenses/new`)
  expect(await screen.findByLabelText('What for?')).toBeVisible()
  expect(router.state.location.pathname).toBe(`${home}/expenses/new`)
})

it('uses the 28th for a later day, and says so', async () => {
  const sent = mockPost(url, recurring)
  await fill('Every month')
  await userEvent.click(row('Date'))
  await setDate('Date', '2026-12-31')
  expect(screen.getByText(/so it uses the 28th/)).toBeVisible()
  expect(row('Recurring')).toHaveAccessibleName(
    'Recurring Every month on the 28th',
  )
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({
    dayOfMonth: 28,
    startDate: '2026-12-28',
  })
})

it('can’t start in the past, or end before it starts', async () => {
  const sent = mockPost(url, recurring)
  await fill('Every week')
  await userEvent.click(row('Date'))
  await setDate('Date', '2026-12-25')
  await setDate('Stop after, optional', '2026-12-20')
  await save()
  expect(screen.getByLabelText('Date')).toHaveAccessibleDescription(
    'Choose today or a later date',
  )
  expect(
    screen.getByLabelText('Stop after, optional'),
  ).toHaveAccessibleDescription('Choose 25 Dec 2026 or later, or none')
  expect(sent).toHaveLength(0)
})

it('goes back to today when it no longer repeats', async () => {
  await fill('Every week')
  await userEvent.click(row('Date'))
  await setDate('Date', '2027-01-15')
  await userEvent.click(screen.getByRole('radio', { name: 'Never' }))
  expect(screen.getByLabelText('Date')).toHaveValue('2026-12-26')
})

const [cleaner, internet, water, gym] = [
  { title: 'Cleaner', status: 'PAUSED' as const, nextDueDate: null },
  { title: 'Internet', nextDueDate: '2026-12-28' },
  {
    title: 'Water',
    frequency: 'WEEKLY' as const,
    nextDueDate: '2026-12-31',
    category: 'Bills',
  },
  { title: 'Gym', status: 'ENDED' as const, nextDueDate: null },
].map((changes, index) => ({ ...recurring, id: `r${index}`, ...changes })) as [
  typeof recurring,
  typeof recurring,
  typeof recurring,
  typeof recurring,
]
const all = pageOf([cleaner, recurring, internet, gym, water])
const listed = () =>
  screen
    .getAllByRole('link', { name: /Your share/ })
    .map((link) => link.textContent)

it('lists what repeats above the expenses, the next one first', async () => {
  mockGet(url, all)
  mockGet(expenses, pageOf([expense('Groceries', [ama])]))
  await openApp(home)
  expect(
    await screen.findByRole('heading', { level: 3, name: 'Recurring' }),
  ).toBeVisible()
  await screen.findByText('Groceries')
  expect(listed()).toEqual([
    'Internet Every month. Next on 28 December 2,400.00 Your share 800.00',
    'Water Every week. Next on 31 December 2,400.00 Your share 800.00',
    'Rent Every month. Next on 1 January 2027 2,400.00 Your share 800.00',
    expect.stringMatching(/^Groceries/),
  ])
  await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
  expect(listed()[3]).toBe('Cleaner Paused 2,400.00 Your share 800.00')
  expect(screen.queryByText('Gym')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Show less' }))
  expect(screen.queryByText('Cleaner')).toBeNull()
})

it.each([
  ['?from=2026-12-01', []],
  ['?sort=largest', []],
  [`?payer=${kofi.userId}`, []],
  ['?category=bills', ['Water']],
])('filters what repeats by %s', async (query, titles) => {
  mockGet(url, all)
  mockGet(expenses, pageOf([expense('Groceries', [ama])]))
  await openApp(home + query)
  await screen.findByText('Groceries')
  if (titles.length > 0) await screen.findByText(titles[0] ?? '')
  for (const title of ['Internet', 'Water', 'Rent']) {
    expect(screen.queryAllByText(title)).toHaveLength(
      titles.includes(title) ? 1 : 0,
    )
  }
})

it('shows what repeats before there are any expenses', async () => {
  mockGet(url, pageOf([recurring]))
  await openApp(home)
  expect(await screen.findByText('Rent')).toBeVisible()
  expect(screen.queryByText('Nothing here yet')).toBeNull()
})

it('still lists the expenses when what repeats doesn’t load', async () => {
  mockGetError(url, errors.rateLimited)
  mockGet(expenses, pageOf([expense('Groceries', [ama])]))
  await openApp(home)
  expect(await screen.findByText('Groceries')).toBeVisible()
  expect(
    await screen.findByText('Couldn’t load the recurring expenses.'),
  ).toBeVisible()
})
