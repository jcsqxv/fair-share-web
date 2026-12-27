import { screen, within } from '@testing-library/react'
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
  settlement,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const paymentsUrl = '/api/v1/groups/{groupId}/settlements'
const home = `/groups/${group.id}`
const sent = {
  ...settlement,
  payer: settlement.recipient,
  recipient: settlement.payer,
}

beforeEach(() => mockGroup())

const open = async (
  balances = balancesOf([debt(ama, kofi, 6240)]),
  inGroup = group,
) => {
  mockGet('/api/v1/groups/{groupId}/balances', balances)
  mockGet('/api/v1/groups/{groupId}', inGroup)
  await openApp(home)
  await screen.findByRole('region', { name: 'Balances' })
}
const section = async () =>
  within(await screen.findByRole('region', { name: 'What you owe' }))

it('says what one payment clears, and leads to settling it', async () => {
  await open()
  const owe = await section()
  expect(owe.getByRole('listitem')).toHaveTextContent(
    'One payment to Kofi Mensah clears it',
  )
  expect(owe.getByRole('listitem')).toHaveTextContent('GHS 62.40')
  expect(
    await owe.findByRole('link', { name: 'Settle up with Kofi Mensah' }),
  ).toHaveAttribute('href', `${home}/settle?to=${kofi.userId}`)
})

it('lists each payment when there are several', async () => {
  await open(balancesOf([debt(ama, kofi, 6240), debt(ama, esi, 1000)]))
  const [first, second] = (await section()).getAllByRole('listitem')
  expect(first).toHaveTextContent('Pay Kofi Mensah')
  expect(second).toHaveTextContent('Pay Esi Boateng')
})

it('shows a payment already recorded instead of offering it again', async () => {
  mockGet(paymentsUrl, pageOf([sent]))
  await open()
  const owe = await section()
  expect(await owe.findByText(/^You recorded/)).toHaveTextContent(
    'You recorded GHS 50.00. Waiting for Kofi Mensah to confirm.',
  )
  expect(owe.getByRole('link')).toHaveAttribute(
    'href',
    `${home}/settlements/${settlement.id}`,
  )
})

it('holds back settling up until it knows what was recorded', async () => {
  mockGetError(paymentsUrl, errors.rateLimited)
  await open()
  await screen.findByRole('alert')
  expect((await section()).queryByRole('link')).toBeNull()
})

it('doesn’t offer to settle up in an archived group', async () => {
  await open(undefined, { ...group, status: 'ARCHIVED' })
  const owe = await section()
  expect(owe.getByRole('listitem')).toHaveTextContent('GHS 62.40')
  expect(owe.queryByRole('link')).toBeNull()
  expect(owe.queryByText(/record it with proof/)).toBeNull()
})

it('isn’t there for someone who owes nothing', async () => {
  await open(flatBalances)
  expect(screen.queryByRole('region', { name: 'What you owe' })).toBeNull()
})
