import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import {
  balancesOf,
  flatBalances,
  flatTotals,
  group,
  kofi,
  pays,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const totalsUrl = '/api/v1/groups/{groupId}/balances/totals'

beforeEach(() => {
  mockGroup()
  mockGet('/api/v1/groups/{groupId}/balances', flatBalances)
})

const open = async (name: string) => {
  await openApp(`/groups/${group.id}/balances/worked-out`)
  return within(await screen.findByRole('region', { name }))
}

it('shows how each member’s balance came about, the person’s own first', async () => {
  const everyone = await open('Where everyone stands')
  const [you, second, third] = await everyone.findAllByRole('listitem')
  expect(you).toHaveTextContent(
    'YouPaid2,760.00Your part970.00Already received1,650.00You are owed140.00',
  )
  expect(second).toHaveTextContent(
    'Kofi MensahPaid100.00Their part1,054.00Already paid back904.00Owes50.00',
  )
  expect(third).toHaveTextContent('Owes90.00')
})

it('says who left, and who is even', async () => {
  mockGet(totalsUrl, {
    ...flatTotals,
    members: [
      {
        ...flatTotals.members[0]!,
        status: 'LEFT',
        paid: 500,
        share: 500,
        sent: 0,
        balance: 0,
      },
    ],
  })
  const everyone = await open('Where everyone stands')
  expect(await everyone.findByRole('listitem')).toHaveTextContent(
    'Kofi Mensah (left)Paid5.00Their part5.00Already paid back0.00Left0.00',
  )
})

it('shows the fewest payments, and how they are chosen', async () => {
  const fewest = await open('Fewest payments')
  expect(fewest.getByText(/^Whoever owes the most pays/)).toBeVisible()
  await fewest.findByText('Kofi pays you')
  expect(
    fewest.getAllByRole('listitem').map((item) => item.textContent),
  ).toEqual(['Kofi pays you 50.00', 'Esi pays you 90.00'])
})

it('starts with ten of each', async () => {
  const people = Array.from({ length: 12 }, (_, n) => ({
    ...kofi,
    userId: `person-${n}`,
    displayName: `Person ${n}`,
  }))
  mockGet(totalsUrl, {
    ...flatTotals,
    members: people.map((one) => ({ ...flatTotals.members[0]!, ...one })),
  })
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf(
      [],
      people.map((one) => pays(one, kofi, 100)),
    ),
  )
  for (const part of [
    await open('Where everyone stands'),
    within(screen.getByRole('region', { name: 'Fewest payments' })),
  ]) {
    expect(await part.findByText('10 of 12')).toBeVisible()
    await userEvent.click(part.getByRole('button', { name: 'Show more' }))
    expect(part.getAllByRole('listitem')).toHaveLength(12)
  }
})

it('keeps the payments when the figures cannot be loaded', async () => {
  mockGetError(totalsUrl, errors.rateLimited)
  const everyone = await open('Where everyone stands')
  expect(await everyone.findByRole('alert')).toHaveTextContent(
    'Couldn’t load everyone’s figures',
  )
  expect(screen.getByRole('region', { name: 'Fewest payments' })).toBeVisible()
  mockGet(totalsUrl, flatTotals)
  await userEvent.click(everyone.getByRole('button', { name: 'Try again' }))
  expect(await everyone.findAllByRole('listitem')).toHaveLength(3)
})

it('goes back to Balances', async () => {
  await open('Fewest payments')
  const trail = screen.getByRole('navigation', { name: 'You are here' })
  expect(
    within(trail)
      .getAllByRole('link')
      .map((link) => link.textContent)
      .filter(Boolean),
  ).toEqual(['Home', 'Flat 4B', 'Balances'])
})

it('shows what is on hold on its own, without counting it', async () => {
  const [, you] = flatTotals.members
  mockGet(totalsUrl, {
    ...flatTotals,
    members: [{ ...you!, paidOnHold: 10000, shareOnHold: 3000 }],
  })
  const everyone = await open('Where everyone stands')
  expect(await everyone.findByRole('listitem')).toHaveTextContent(
    'YouPaid2,760.00Your part970.00Already received1,650.00You are owed140.00On hold, not counted100.00 paid, 30.00 of your part',
  )
})
