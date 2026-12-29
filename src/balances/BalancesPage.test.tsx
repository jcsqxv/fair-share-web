import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import {
  ama,
  balancesOf,
  debt,
  esi,
  flatBalances,
  groceries,
  group,
  kofi,
  objection,
  pageOf,
  pays,
  settlement,
  withObjections,
  yaw,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const balancesUrl = '/api/v1/groups/{groupId}/balances'
const paymentsUrl = '/api/v1/groups/{groupId}/settlements'
const home = `/groups/${group.id}`
const payment = `${home}/settlements/${settlement.id}`

const between = (payer: typeof ama, recipient: typeof ama, amount: number) => ({
  ...settlement,
  payer: { id: payer.userId, displayName: payer.displayName },
  recipient: { id: recipient.userId, displayName: recipient.displayName },
  amount,
})

beforeEach(() => mockGroup())

const open = async (balances = flatBalances, inGroup = group) => {
  mockGet(balancesUrl, balances)
  mockGet('/api/v1/groups/{groupId}', inGroup)
  await openApp(`${home}/balances`)
  return within(await screen.findByRole('region', { name: 'To settle' }))
}
const owing = balancesOf([debt(ama, kofi, 6240)])
const paymentRows = async () =>
  within(await screen.findByRole('region', { name: 'Payments' }))

it('starts with the person’s own balance, and leads to how it came about', async () => {
  await open()
  const own = await screen.findByRole('link', { name: /^You are owed/ })
  expect(own).toHaveTextContent('You are owed GHS 140')
  expect(own).toHaveAttribute('href', `${home}/balances/worked-out`)
})

it('shows the payments that settle the group', async () => {
  const plan = await open()
  expect(plan.getByText(/^Two payments and everyone is square/)).toBeVisible()
  await plan.findAllByText('Not paid')
  const [first, second] = plan.getAllByRole('listitem')
  expect(first).toHaveTextContent('Kofi pays you Not paid GHS 50')
  expect(second).toHaveTextContent('Esi pays you Not paid GHS 90')
  expect(within(first!).queryByRole('link')).toBeNull()
  expect(
    plan.getByRole('link', { name: 'See how this was worked out' }),
  ).toHaveAttribute('href', `${home}/balances/worked-out`)
})

it('offers to pay only what the person pays, and puts it first', async () => {
  const plan = await open(
    balancesOf([debt(esi, kofi, 9000), debt(ama, kofi, 6240)]),
  )
  const pay = await plan.findByRole('link', { name: /Pay$/ })
  expect(pay).toHaveTextContent('You pay Kofi You haven’t paid GHS 62.40')
  expect(pay).toHaveAttribute('href', `${home}/settle?to=${kofi.userId}`)
  expect(plan.getAllByRole('listitem')[0]).toContainElement(pay)
  expect(plan.getAllByRole('listitem')[1]).toHaveTextContent(
    'Esi pays Kofi Not paid GHS 90.00',
  )
})

it('shows a payment of the person’s own instead of offering it again', async () => {
  mockGet(paymentsUrl, pageOf([between(ama, kofi, 6240)]))
  const plan = await open(owing)
  const sent = await plan.findByRole('link', { name: /See it$/ })
  expect(sent).toHaveTextContent('You pay Kofi Waiting for an answer')
  expect(sent).toHaveAttribute('href', payment)
  expect(plan.queryByRole('link', { name: /Pay$/ })).toBeNull()
})

it('says how much is paid when it isn’t all of it', async () => {
  mockGet(paymentsUrl, pageOf([between(ama, kofi, 4000)]))
  const plan = await open(owing)
  expect(await plan.findByRole('link', { name: /See it$/ })).toHaveTextContent(
    'You paid 40, waiting for an answer GHS 62.40',
  )
})

it('leads to a payment the person has to check', async () => {
  mockGet(paymentsUrl, pageOf([settlement]))
  const plan = await open()
  const check = await plan.findByRole('link', { name: /Check$/ })
  expect(check).toHaveTextContent('Kofi pays you Says it’s paid GHS 50')
  expect(check).toHaveAttribute('href', payment)
})

it('shows a payment between two others without asking for an answer', async () => {
  mockGet(paymentsUrl, pageOf([between(esi, kofi, 1000)]))
  const plan = await open(balancesOf([debt(esi, kofi, 1000)]))
  expect(await plan.findByRole('link', { name: /See it$/ })).toHaveTextContent(
    'Esi pays Kofi Says it’s paid',
  )
})

it('says which payment didn’t arrive', async () => {
  mockGet(
    paymentsUrl,
    pageOf([{ ...between(ama, kofi, 6240), status: 'DISPUTED' }]),
  )
  const plan = await open(owing)
  expect(await plan.findByRole('link', { name: /Fix$/ })).toHaveTextContent(
    'You pay Kofi Didn’t arrive',
  )
})

it('reads every page of payments before it says what is paid', async () => {
  mockGet(paymentsUrl, (url) => {
    const page = Number(url.searchParams.get('page'))
    return {
      content: page === 1 ? [between(ama, kofi, 6240)] : [],
      page: { number: page, size: 100, totalElements: 101, totalPages: 2 },
    }
  })
  const plan = await open(owing)
  expect(await plan.findByText('Waiting for an answer')).toBeVisible()
})

it('doesn’t offer to pay before it knows what was paid', async () => {
  mockGetError(paymentsUrl, errors.rateLimited)
  const plan = await open(owing)
  const alert = await plan.findByRole('alert')
  expect(alert).toHaveTextContent('Couldn’t check what is already paid')
  expect(plan.queryByRole('link', { name: /Pay$/ })).toBeNull()
  expect(plan.queryByText('You haven’t paid')).toBeNull()

  mockGet(paymentsUrl, pageOf([]))
  await userEvent.click(
    within(alert).getByRole('button', { name: 'Try again' }),
  )
  expect(await plan.findByRole('link', { name: /Pay$/ })).toBeVisible()
  await waitFor(() => expect(plan.queryByRole('alert')).toBeNull())
})

it('doesn’t offer to pay in an archived group', async () => {
  const plan = await open(owing, { ...group, status: 'ARCHIVED' })
  expect(await plan.findByText('You haven’t paid')).toBeVisible()
  expect(plan.queryByRole('link', { name: /Pay$/ })).toBeNull()
})

it('settles debts through somebody else when the plan says so', async () => {
  const plan = await open(
    balancesOf(
      [debt(kofi, ama, 5000), debt(ama, esi, 5000)],
      [pays(kofi, esi, 5000)],
    ),
  )
  expect(plan.getByText(/^One payment and/)).toBeVisible()
  expect(plan.getByRole('listitem')).toHaveTextContent('Kofi pays Esi')
})

it('starts with six of them', async () => {
  const people = Array.from({ length: 8 }, (_, n) => ({
    ...kofi,
    userId: `person-${n}`,
    displayName: `Person${n} Mensah`,
  }))
  const plan = await open(
    balancesOf(people.map((one) => debt(one, ama, 1000))),
    { ...group, activeMembers: [ama, ...people] },
  )
  expect(plan.getAllByRole('listitem')).toHaveLength(6)
  expect(plan.getByText('6 of 8')).toBeVisible()
  await userEvent.click(plan.getByRole('button', { name: 'Show more' }))
  expect(plan.getAllByRole('listitem')).toHaveLength(8)
  expect(plan.queryByRole('button', { name: 'Show more' })).toBeNull()
})

it('says so when nobody owes anything', async () => {
  const plan = await open(balancesOf([]))
  expect(
    plan.getByText('Everyone is square. There’s nothing to pay.'),
  ).toBeVisible()
  expect(plan.queryByRole('listitem')).toBeNull()
  expect(
    screen.getByRole('region', { name: 'Your balance' }),
  ).toHaveTextContent('You’re square GHS 0')
})

it('lists every payment, with what came of it', async () => {
  mockGet(
    paymentsUrl,
    pageOf([
      settlement,
      { ...between(ama, esi, 1000), id: 'b', status: 'CONFIRMED' },
      { ...between(esi, kofi, 500), id: 'c', status: 'CANCELLED' },
      { ...between(yaw, ama, 700), id: 'd', status: 'DISPUTED' },
    ]),
  )
  await open()
  const list = await paymentRows()
  await list.findByText('Yaw (left) paid you')
  const rows = list.getAllByRole('link')
  expect(rows.map((row) => row.getAttribute('href'))).toEqual([
    payment,
    `${home}/settlements/b`,
    `${home}/settlements/c`,
    `${home}/settlements/d`,
  ])
  expect(rows[0]).toHaveTextContent(/^Kofi paid you .+ 50\.00 Waiting$/)
  expect(rows[1]).toHaveTextContent(/^You paid Esi .+ 10\.00 Confirmed$/)
  expect(rows[2]).toHaveTextContent(/^Esi paid Kofi .+ 5\.00 Cancelled$/)
  expect(rows[3]).toHaveTextContent(/ 7\.00 Didn’t arrive$/)
})

it('lists payments ten at a time', async () => {
  const many = Array.from({ length: 12 }, (_, n) => ({
    ...settlement,
    id: `payment-${n}`,
  }))
  mockGet(paymentsUrl, ({ searchParams }) =>
    pageOf(
      many,
      Number(searchParams.get('page')),
      Number(searchParams.get('size')),
    ),
  )
  await open()
  const list = await paymentRows()
  expect(await list.findByText('10 of 12')).toBeVisible()
  await userEvent.click(list.getByRole('button', { name: 'Show more' }))
  await waitFor(() => expect(list.getAllByRole('link')).toHaveLength(12))
})

it('says so when there are no payments yet', async () => {
  await open()
  expect(
    await (await paymentRows()).findByText('No payments yet.'),
  ).toBeVisible()
})

it('offers another try when the balances cannot be loaded', async () => {
  mockGetError(balancesUrl, errors.rateLimited)
  await openApp(`${home}/balances`)
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(screen.getByRole('button', { name: /again/i })).toBeVisible()
})

it('lists what is on hold, with the reason', async () => {
  mockGet(
    '/api/v1/groups/{groupId}/expenses/{expenseId}',
    withObjections(groceries, objection(kofi, 'I was away that week.')),
  )
  const one = {
    expenseId: groceries.id,
    title: 'Groceries',
    expenseDate: '2026-12-26',
    amount: 10000,
    yourPaid: 10000,
    yourShare: 0,
    objectedBy: [{ userId: kofi.userId, displayName: kofi.displayName }],
  }
  await open({
    ...flatBalances,
    onHold: [
      one,
      {
        ...one,
        expenseId: 'rent',
        title: 'Rent',
        objectedBy: [
          { userId: ama.userId, displayName: ama.displayName },
          { userId: esi.userId, displayName: esi.displayName },
        ],
      },
      { ...one, expenseId: 'gas', title: 'Gas', objectedBy: [] },
    ],
  })
  const list = within(screen.getByRole('region', { name: 'On hold' }))
  expect(
    list.getByText('Not counted above until it’s sorted out.'),
  ).toBeVisible()
  await list.findByText('Kofi says this isn’t right: “I was away that week.”')
  expect(
    list.getAllByRole('link').map((row) => row.textContent.trim()),
  ).toEqual([
    'Groceries Kofi says this isn’t right: “I was away that week.” 100.00',
    'Rent You and Esi say this isn’t right 100.00',
    'Gas On hold 100.00',
  ])
  expect(list.getAllByRole('link')[0]).toHaveAttribute(
    'href',
    `${home}/expenses/${groceries.id}`,
  )
})

it('says nothing about holds when there are none', async () => {
  await open()
  expect(screen.queryByRole('region', { name: 'On hold' })).toBeNull()
})
