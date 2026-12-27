import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import { userManager } from '@/auth/session'
import {
  ama,
  esi,
  expenseDetail,
  groceries,
  group,
  kofi,
  yaw,
} from '@/test/data'
import { mockGet } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/expenses/{expenseId}'
const page = `/groups/${group.id}/expenses/groceries`

beforeEach(() => mockGroup())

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

const many = Array.from({ length: 23 }, (_, index) => ({
  ...kofi,
  userId: `person-${index}`,
  displayName: `Friend ${String.fromCharCode(65 + index)}`,
}))

it('says what it was, and who gets back or owes what', async () => {
  await open({ ...groceries, notes: 'Weekly shop.\nWith soap.' })
  expect(
    screen.getByText('Food, 26 Dec 2026. Added by you.'),
  ).toBeInTheDocument()
  expect(rows('GHS 300.00, split equally')).toEqual([
    'You get back: GHS 200.00',
    'Kofi owes: GHS 100.00',
    'Esi owes: GHS 100.00',
  ])
  expect(section('Paid by').getByRole('listitem')).toHaveTextContent(
    /You.*300\.00/,
  )
  expect(section('Notes').getByText(/With soap/)).toHaveClass(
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

it('says that nobody owes anybody when each paid their own', async () => {
  await open(
    expenseDetail('Groceries', {
      amount: 200,
      splitType: 'EXACT',
      paid: [
        [ama, 100],
        [kofi, 100],
      ],
      shares: [
        [ama, 100],
        [kofi, 100],
      ],
    }),
  )
  expect(
    section('GHS 2.00, exact amounts').getByText(/Nobody owes anybody/),
  ).toBeVisible()
  expect(
    section('2 people paid GHS 2.00').getAllByRole('listitem'),
  ).toHaveLength(2)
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
  expect(screen.getByText('26 Dec 2026. Added by Kofi Mensah.')).toBeVisible()
  expect(rows('GHS 90.00, split equally')).toEqual([
    'You owe: GHS 45.00',
    'Kofi gets back: GHS 45.00',
  ])
  expect(rows('Paid in USD')).toEqual([
    'Amount: USD 8.00',
    'Rate on 25 Dec 2026: 1 USD = 11.25 GHS',
    'In this group: GHS 90.00',
  ])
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

it('sums up the shares of many people, and finds one of them', async () => {
  await open(
    expenseDetail('Kakum trip', {
      amount: 90000,
      splitType: 'EXACT',
      paid: [[ama, 90000]],
      shares: [
        [ama, 4500],
        ...many.map((person, index) => [person, 1000 + index] as const),
      ],
    }),
    { ...group, activeMembers: [ama, ...many] },
  )
  const people = section('24 people, exact amounts')
  const names = () =>
    people.getAllByRole('listitem').map((item) => item.textContent)
  expect(screen.getByText('Your share')).toBeVisible()
  expect(screen.getByText('23 others')).toBeVisible()
  expect(names()).toHaveLength(8)
  // The person themselves, then the largest shares.
  expect(names().slice(0, 2)).toEqual(['You45.00', 'Friend W10.22'])

  await userEvent.type(people.getByLabelText('Find someone'), ' friend a')
  expect(names()).toEqual(['Friend A10.00'])
  await userEvent.type(people.getByLabelText('Find someone'), 'zz')
  expect(people.getByRole('status')).toHaveTextContent('Nobody by that name')

  await userEvent.clear(people.getByLabelText('Find someone'))
  await userEvent.click(people.getByRole('button', { name: 'Show all 24' }))
  expect(names()).toHaveLength(24)
})

it('gives an equal share once for everyone', async () => {
  await open(
    expenseDetail('Drinks', {
      amount: 9000,
      paid: [[kofi, 9000]],
      shares: many.slice(0, 9).map((person) => [person, 1000] as const),
    }),
    { ...group, activeMembers: [ama, kofi, ...many] },
  )
  const people = section('9 people, GHS 10.00 each')
  expect(people.getAllByRole('listitem')).toHaveLength(9)
  expect(people.queryByLabelText('Find someone')).toBeNull()
  // The person isn't part of it.
  expect(screen.getByText('9 people')).toBeVisible()
  expect(screen.queryByText('Your share')).toBeNull()
})

it('marks people who left', async () => {
  await open(
    expenseDetail('Taxi', {
      amount: 200,
      paid: [[yaw, 200]],
      shares: [[ama, 200]],
    }),
  )
  expect(section('Paid by').getByRole('listitem')).toHaveTextContent(
    'Yaw Darko (left)',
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
  expect(section('Change it').getByText(/^Only/)).toHaveTextContent(
    'Only Kofi Mensah, who added it, or an admin can change this.',
  )
})

it('says that nothing changes in an archived group', async () => {
  await open(groceries, { ...group, status: 'ARCHIVED' })
  expect(section('Change it').getByText(/archived/)).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
})

it('explains a deleted expense, and offers nothing to do', async () => {
  await open({
    ...expenseDetail('Taxi home', {
      amount: 4500,
      paid: [[kofi, 4500]],
      shares: [
        [esi, 2250],
        [kofi, 2250],
      ],
    }),
    deleted: true,
  })
  expect(section('Deleted').getByText(/doesn’t count/)).toBeVisible()
  expect(rows('What it was')).toEqual([
    'Amount: GHS 45.00',
    'Paid by: Kofi Mensah',
    'Split equally between: Kofi and Esi',
  ])
  expect(screen.queryByRole('region', { name: 'Change it' })).toBeNull()
})

it('is where someone lands who signs in from an email', async () => {
  await openApp(page)
  await userManager.removeUser()
  const signIn = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue()
  await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }))
  expect(signIn).toHaveBeenCalledWith({ state: { returnTo: page } })
  signIn.mockRestore()
})
