import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { userManager } from '@/auth/session'
import { hideAmounts } from '@/money/hidden'
import {
  ama,
  esi,
  expenseDetail,
  groceries,
  group,
  kofi,
  yaw,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/expenses/{expenseId}'
const page = `/groups/${group.id}/expenses/groceries`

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

const open = async (expense: typeof groceries, inGroup = group) => {
  mockGet(url, expense)
  mockGet('/api/v1/groups/{groupId}', inGroup)
  await openApp(page)
  await screen.findByRole('heading', { level: 1, name: expense.title })
}
// Money is kept on one line by a space of its own kind.
const section = (name: string) =>
  within(
    screen.getByRole('region', {
      name: (found) => found.replaceAll('\u00A0', ' ') === name,
    }),
  )
/** A section's rows, each as "term: value". */
const rows = (name: string) =>
  section(name)
    .getAllByRole('term')
    .map((term) =>
      `${term.textContent}: ${term.nextElementSibling?.textContent}`.replaceAll(
        '\u00A0',
        ' ',
      ),
    )

/** The people of What it changes, each with why and how much. */
const changes = () =>
  section('What it changes')
    .getAllByRole('listitem')
    .map((row) => row.textContent)
const total = () => screen.getByRole('region', { name: 'Total' })
const bar = () => total().querySelector('[data-slot=share-bar]')
const mine = () => bar()?.firstElementChild

const many = Array.from({ length: 23 }, (_, index) => ({
  ...kofi,
  userId: `person-${index}`,
  displayName: `Friend ${String.fromCharCode(65 + index)}`,
}))

it('says what it cost, who paid, and what it changes for each person', async () => {
  await open({ ...groceries, notes: 'Weekly shop.\nWith soap.' })
  expect(screen.getByText('Food, today. Added by you.')).toBeVisible()
  expect(total()).toHaveTextContent(/GHS\s300\.00/)
  expect(total()).toHaveTextContent('You paid, split equally')
  expect(total()).toHaveTextContent('Your share 100.00')
  expect(total()).toHaveClass('block-you')
  // The bar that the list has: their share, whoever paid.
  expect(mine()).toHaveStyle({ width: `${(100 * 10000) / 30000}%` })
  expect(changes()).toEqual([
    'You get back You paid 300.00, and 100.00 was your own part 200.00',
    'Kofi owes Kofi paid nothing towards this 100.00',
    'Esi owes Esi paid nothing towards this 100.00',
  ])
  expect(section('Note').getByText(/With soap/)).toHaveClass(
    'whitespace-pre-line',
  )
  expect(screen.queryByRole('region', { name: /^Paid in/ })).toBeNull()
})

it('names the expense in the top bar, and above its form', async () => {
  await open(groceries)
  const here = () => screen.getByRole('navigation', { name: 'You are here' })
  expect(within(here()).getByText('Groceries')).toHaveAttribute(
    'aria-current',
    'page',
  )
  await userEvent.click(screen.getByRole('link', { name: 'Edit' }))
  await screen.findByRole('heading', { name: 'Edit expense' })
  expect(screen.getByRole('banner')).toHaveTextContent('Edit Groceries')
})

it('says what each paid when the person paid a part', async () => {
  await open(
    expenseDetail('Internet', {
      amount: 9000,
      expenseDate: '2026-12-25',
      paid: [
        [ama, 6000],
        [kofi, 3000],
      ],
      shares: [
        [ama, 3000],
        [kofi, 3000],
        [esi, 3000],
      ],
    }),
  )
  expect(screen.getByText('Yesterday. Added by you.')).toBeVisible()
  expect(total()).toHaveTextContent(
    'You paid 60.00, Kofi paid 30.00. Split equally',
  )
  expect(total()).toHaveClass('block-you')
  expect(mine()).toHaveStyle({ width: `${(100 * 3000) / 9000}%` })
  expect(changes()).toEqual([
    'You get back You paid 60.00, and 30.00 was your own part 30.00',
    'Kofi is even Kofi paid exactly their own part 0.00',
    'Esi owes Esi paid nothing towards this 30.00',
  ])
})

it('adds up what several others paid', async () => {
  const several = expenseDetail('Weekend house', {
    amount: 9000,
    paid: [
      [ama, 3000],
      [kofi, 4000],
      [esi, 2000],
    ],
    shares: [
      [ama, 3000],
      [kofi, 3000],
      [esi, 3000],
    ],
  })
  await open(several)
  expect(total()).toHaveTextContent(
    'You paid 30.00, 2 others paid 60.00. Split equally',
  )
  expect(bar()).toBeInTheDocument()
  act(() => hideAmounts(true))
  expect(total()).toHaveClass('block-you')
  expect(bar()).toBeNull()
})

it('shows a converted expense in both currencies, with the rate', async () => {
  await open(
    expenseDetail('Drinks', {
      amount: 800,
      currency: 'USD',
      exchangeRate: 11.25,
      rateDate: '2026-12-25',
      createdBy: { id: kofi.userId, displayName: kofi.displayName },
      paid: [[kofi, 800, 9000]],
      shares: [
        [ama, 400, 4500],
        [kofi, 400, 4500],
      ],
    }),
  )
  expect(screen.getByText('Today. Added by Kofi.')).toBeVisible()
  expect(total()).toHaveClass('block-other')
  expect(mine()).toHaveStyle({ width: '50%' })
  expect(total()).toHaveTextContent(
    'Kofi paid, split equally between you and Kofi',
  )
  expect(rows('Paid in USD')).toEqual([
    'Amount: USD 8.00',
    'Rate on 25 Dec 2026: 1 USD = 11.25 GHS',
    'In this group: GHS 90.00',
  ])
})

it('gives the share in the person’s own currency too', async () => {
  const [first, ...others] = groceries.splits
  const splits = [first!, ...others].map((split) => ({
    ...split,
    targetAmount: 1640,
    targetCurrency: 'GHS',
  }))
  await open(
    { ...groceries, groupCurrency: 'USD', splits },
    { ...group, currency: 'USD' },
  )
  expect(total()).toHaveTextContent(/USD\s100\.00/)
  expect(total()).toHaveTextContent(/GHS\s16\.40, in your currency/)
})

it('keeps a tiny rate readable', async () => {
  await open({
    ...groceries,
    originalCurrency: 'JPY',
    exchangeRate: 0.0000712345678,
  })
  expect(rows('Paid in JPY')[1]).toBe(
    'Rate on 26 Dec 2026: 1 JPY = 0.0000712346 GHS',
  )
})

it('starts with eight people, the person first', async () => {
  await open(
    expenseDetail('Kakum trip', {
      amount: 90000,
      splitType: 'EXACT',
      paid: [[kofi, 90000]],
      shares: [[ama, 4500], ...many.map((person) => [person, 1000] as const)],
    }),
    { ...group, activeMembers: [ama, kofi, ...many] },
  )
  expect(total()).toHaveTextContent('Kofi paid, split by exact amounts')
  expect(changes()).toHaveLength(8)
  expect(changes().slice(0, 2)).toEqual([
    'You owe You paid nothing towards this 45.00',
    'Kofi gets back Kofi paid 900.00, all for others 900.00',
  ])
  expect(section('What it changes').getByText('8 of 25')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
  expect(changes()).toHaveLength(16)
})

it('marks people who left, and says when the person has no share', async () => {
  await open(
    expenseDetail('Taxi', {
      amount: 200,
      paid: [[yaw, 200]],
      shares: [[kofi, 200]],
    }),
  )
  expect(total()).toHaveTextContent('Yaw paid, all for Kofi')
  expect(total()).toHaveTextContent('You have no share')
  expect(bar()).toBeNull()
  expect(changes()[0]).toBe(
    'Yaw (left) gets back Yaw paid 2.00, all for others 2.00',
  )
})

it('leads to the recurring expense that added it', async () => {
  await open({ ...groceries, recurringExpenseId: 'weekly' })
  expect(
    screen.getByText(/Added by a recurring expense that you set up/),
  ).toBeVisible()
  expect(
    screen.getByRole('link', { name: 'See the recurring expense' }),
  ).toHaveAttribute('href', `/groups/${group.id}/recurring-expenses/weekly`)
})

it('says who can change it to someone who can’t', async () => {
  await open(
    {
      ...groceries,
      createdBy: { id: kofi.userId, displayName: kofi.displayName },
    },
    { ...group, activeMembers: [{ ...ama, role: 'MEMBER' }, kofi, esi] },
  )
  expect(
    screen.getByText(/Only Kofi or an admin can change it\.$/),
  ).toBeVisible()
  expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
})

it('says that nothing changes in an archived group', async () => {
  await open(groceries, { ...group, status: 'ARCHIVED' })
  expect(screen.getByText(/This group is archived/)).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
})

const deleted = {
  ...groceries,
  deleted: true,
  deletedAt: '2026-12-24T09:00:00Z',
  deletedBy: { id: kofi.userId, displayName: kofi.displayName },
}
const restoreUrl = `${url}/restore` as const
const putBack = () => screen.getByRole('button', { name: 'Put back' })

it('says who deleted it, and that it doesn’t count', async () => {
  await open(deleted)
  expect(total()).toHaveTextContent(
    'Deleted by Kofi on 24 December, so it doesn’t count',
  )
  expect(total()).not.toHaveTextContent('Your share')
  expect(changes()).toEqual([
    'You It doesn’t count 0.00',
    'Kofi It doesn’t count 0.00',
    'Esi It doesn’t count 0.00',
  ])
  expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull()
})

it('doesn’t know who deleted an old one', async () => {
  await open({ ...deleted, deletedBy: null, deletedAt: null })
  expect(total()).toHaveTextContent('Deleted, so it doesn’t count')
})

it('puts a deleted one back', async () => {
  await open(deleted)
  const sent = mockPost(restoreUrl, groceries)
  mockGet(url, groceries)
  await userEvent.click(putBack())
  await waitFor(() =>
    expect(total()).toHaveTextContent('You paid, split equally'),
  )
  expect(sent).toHaveLength(1)
  await waitFor(() =>
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveFocus(),
  )
})

it.each([
  [
    'someone in it left',
    errors.formerMemberBalance,
    errors.formerMemberBalance.message,
  ],
  ['no answer came', 'no connection' as const, 'Try again to be sure'],
])('says why it isn’t back when %s', async (_, answer, text) => {
  await open(deleted)
  mockPost(restoreUrl, answer)
  await userEvent.click(putBack())
  expect(await screen.findByRole('alert')).toHaveTextContent(text)
  expect(putBack()).toBeEnabled()
})

it('lets only its creator or an admin put it back', async () => {
  await open(
    { ...deleted, createdBy: deleted.deletedBy },
    { ...group, activeMembers: [{ ...ama, role: 'MEMBER' }, kofi, esi] },
  )
  expect(
    screen.getByText(/Only Kofi or an admin can put it back/),
  ).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Put back' })).toBeNull()
})

it('is where someone lands who signs in from an email', async () => {
  await openApp(page)
  await userManager.removeUser()
  const signIn = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue()
  await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }))
  expect(signIn).toHaveBeenCalledWith({ state: { returnTo: page } })
  signIn.mockRestore()
})
