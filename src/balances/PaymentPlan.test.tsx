import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import {
  ama,
  balancesOf,
  debt,
  esi,
  flatBalances,
  group,
  kofi,
  pageOf,
  pays,
  settlement,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const paymentsUrl = '/api/v1/groups/{groupId}/settlements'
const home = `/groups/${group.id}`

const between = (payer: typeof ama, recipient: typeof ama, amount: number) => ({
  ...settlement,
  id: `${payer.userId}-${recipient.userId}`,
  payer: { id: payer.userId, displayName: payer.displayName },
  recipient: { id: recipient.userId, displayName: recipient.displayName },
  amount,
})

beforeEach(() => mockGroup())

const openPlan = async (
  name: string,
  balances = flatBalances,
  inGroup = group,
) => {
  mockGet('/api/v1/groups/{groupId}/balances', balances)
  mockGet('/api/v1/groups/{groupId}', inGroup)
  await openApp(`${home}/balances`)
  return within(await screen.findByRole('region', { name }))
}
const owing = balancesOf([debt(ama, kofi, 6240)])
const one = 'One payment settles Flat 4B'

it('shows the payments of the API’s own example', async () => {
  const plan = await openPlan('Two payments settle Flat 4B')
  const [first, second] = plan.getAllByRole('listitem')
  expect(first).toHaveTextContent('Kofi paysGHS 50.00to You')
  expect(second).toHaveTextContent('Esi paysGHS 90.00to You')
  expect(await plan.findAllByText('Not paid yet.')).toHaveLength(2)
  expect(plan.queryByRole('link')).toBeNull()
})

it('offers to settle only what the person pays, and puts it first', async () => {
  const plan = await openPlan(
    'Two payments settle Flat 4B',
    balancesOf([debt(esi, kofi, 9000), debt(ama, kofi, 6240)]),
  )
  expect(plan.getAllByRole('listitem')[0]).toHaveTextContent(
    'You payGHS 62.40to Kofi',
  )
  const link = await plan.findByRole('link', { name: 'Settle up with Kofi' })
  expect(link).toHaveAttribute('href', `${home}/settle?to=${kofi.userId}`)
  expect(plan.getAllByRole('link')).toHaveLength(1)
})

it('shows a payment the person recorded instead of offering it again', async () => {
  mockGet(paymentsUrl, pageOf([between(ama, kofi, 6240)]))
  const plan = await openPlan(one, owing)
  expect(await plan.findByText('Waiting for Kofi to confirm.')).toBeVisible()
  expect(
    plan.getByRole('link', { name: 'See payment to Kofi' }),
  ).toHaveAttribute('href', `${home}/settlements/${ama.userId}-${kofi.userId}`)
  expect(plan.queryByRole('link', { name: /Settle up/ })).toBeNull()
})

it('says how much was recorded when it isn’t the whole payment', async () => {
  mockGet(paymentsUrl, pageOf([between(ama, kofi, 4000)]))
  const plan = await openPlan(one, owing)
  expect(await plan.findByText(/^You recorded/)).toHaveTextContent(
    'You recorded GHS 40.00. Waiting for Kofi to confirm.',
  )
})

it('leads to a payment the person has to answer', async () => {
  mockGet(paymentsUrl, pageOf([settlement]))
  const plan = await openPlan('Two payments settle Flat 4B')
  expect(await plan.findByText('Kofi says it’s paid.')).toBeVisible()
  expect(
    plan.getByRole('link', { name: 'Review payment from Kofi' }),
  ).toHaveAttribute('href', `${home}/settlements/${settlement.id}`)
  const everyone = screen.getByRole('region', { name: 'Everyone’s balance' })
  expect(everyone).toHaveTextContent('KofiSays paid')
})

it('says who has to answer a payment between two others', async () => {
  mockGet(paymentsUrl, pageOf([between(esi, kofi, 1000)]))
  const plan = await openPlan(one, balancesOf([debt(esi, kofi, 1000)]))
  expect(
    await plan.findByText('Esi says it’s paid. Waiting for Kofi to confirm.'),
  ).toBeVisible()
  expect(plan.queryByRole('link')).toBeNull()
})

it('lists recorded payments the plan doesn’t have', async () => {
  mockGet(paymentsUrl, pageOf([between(kofi, esi, 1500)]))
  await openPlan('Two payments settle Flat 4B')
  const others = within(
    await screen.findByRole('region', { name: 'Other recorded payments' }),
  )
  expect(others.getAllByRole('listitem')).toHaveLength(1)
  expect(others.getByRole('listitem')).toHaveTextContent(
    'Kofi paysGHS 15.00to Esi',
  )
})

it('keeps them when the group is settled', async () => {
  mockGet(paymentsUrl, pageOf([settlement]))
  const others = await openPlan('Other recorded payments', balancesOf([]))
  expect(
    others.getByRole('link', { name: 'Review payment from Kofi' }),
  ).toBeVisible()
})

it('reads every page of recorded payments', async () => {
  mockGet(paymentsUrl, (url) => {
    const page = Number(url.searchParams.get('page'))
    return {
      content: page === 1 ? [between(ama, kofi, 6240)] : [],
      page: { number: page, size: 100, totalElements: 101, totalPages: 2 },
    }
  })
  const plan = await openPlan(one, owing)
  expect(await plan.findByText('Waiting for Kofi to confirm.')).toBeVisible()
})

it('holds back settling up until it knows what was recorded', async () => {
  mockGetError(paymentsUrl, errors.rateLimited)
  const plan = await openPlan(one, owing)
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('Couldn’t check which payments are recorded')
  expect(plan.queryByRole('link')).toBeNull()
  expect(plan.queryByText('Not paid yet.')).toBeNull()

  mockGet(paymentsUrl, pageOf([]))
  await userEvent.click(
    within(alert).getByRole('button', { name: 'Try again' }),
  )
  expect(await plan.findByRole('link', { name: /Settle up/ })).toBeVisible()
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
})

it('doesn’t offer to settle up in an archived group', async () => {
  const plan = await openPlan(one, owing, { ...group, status: 'ARCHIVED' })
  expect(await plan.findByText('Not paid yet.')).toBeVisible()
  expect(plan.queryByRole('link')).toBeNull()
})

it('settles debts through somebody else when the plan says so', async () => {
  const plan = await openPlan(
    one,
    balancesOf(
      [debt(kofi, ama, 5000), debt(ama, esi, 5000)],
      [pays(kofi, esi, 5000)],
    ),
  )
  expect(plan.getByRole('listitem')).toHaveTextContent(
    'Kofi paysGHS 50.00to Esi',
  )
})
