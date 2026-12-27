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
  pays,
  yaw,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const balancesUrl = '/api/v1/groups/{groupId}/balances'

beforeEach(() => mockGroup())

const open = async (balances = flatBalances, inGroup = group) => {
  mockGet(balancesUrl, balances)
  mockGet('/api/v1/groups/{groupId}', inGroup)
  await openApp(`/groups/${group.id}/balances`)
  await screen.findByRole('heading', { level: 1, name: 'Flat 4B' })
}
const section = async (name: string) =>
  within(await screen.findByRole('region', { name }))
const items = (within_: Awaited<ReturnType<typeof section>>) =>
  within_
    .getAllByRole('listitem')
    .map((item) => item.textContent?.replaceAll('\u00A0', ' '))

it('says who is owed and who owes, in words and with a sign', async () => {
  await open()
  const everyone = await section('Everyone’s balance')
  expect(everyone.getByText('You’re owed').parentElement).toHaveTextContent(
    'You’re owedGHS +140',
  )
  expect(items(everyone)).toEqual(['EsiOwesGHS −90', 'KofiOwesGHS −50'])
})

it('says which way it goes for someone who owes', async () => {
  await open(balancesOf([debt(ama, kofi, 6240)]))
  const everyone = await section('Everyone’s balance')
  expect(everyone.getByText('You owe').parentElement).toHaveTextContent(
    'You oweGHS −62.40',
  )
  expect(items(everyone)).toEqual([
    'KofiIs owedGHS +62.40',
    'EsiSquareGHS 0.00',
  ])
})

it('counts someone who left the group with a debt', async () => {
  await open(balancesOf([debt(yaw, ama, 100)]))
  const everyone = items(await section('Everyone’s balance'))
  expect(everyone[0]).toBe('Yaw (left)OwesGHS −1')
})

it('lists the rest of a large group under the largest five', async () => {
  const people = Array.from({ length: 7 }, (_, n) => ({
    ...kofi,
    userId: `person-${n}`,
    displayName: `Person${n} Mensah`,
  }))
  await open(
    balancesOf(people.slice(0, 6).map((one, n) => debt(one, ama, 1000 + n))),
    { ...group, activeMembers: [ama, ...people] },
  )
  expect(items(await section('Everyone’s balance'))).toHaveLength(5)
  expect(items(await section('The other 2'))).toEqual([
    'Person0 MensahOwes GHS 10.00',
    'Person6 MensahSquare',
  ])
})

it('says so when nobody owes anything', async () => {
  await open(balancesOf([]))
  expect(
    await screen.findByRole('heading', { name: 'All square' }),
  ).toBeVisible()
  expect(screen.getByText('Nobody in Flat 4B owes anything.')).toBeVisible()
  expect(screen.queryByRole('region', { name: 'Before the plan' })).toBeNull()
})

it('lists who owes whom before the plan, the person’s own debts first', async () => {
  await open(
    balancesOf(
      [debt(esi, kofi, 1000), debt(kofi, ama, 6000), debt(ama, esi, 500)],
      [pays(kofi, ama, 5000)],
    ),
  )
  const before = await section('Before the plan')
  expect(items(before)).toEqual([
    'Kofi owes youGHS 60.00',
    'You owe EsiGHS 5.00',
    'Esi owes KofiGHS 10.00',
  ])
})

it('explains debts that cancel each other out', async () => {
  await open(
    balancesOf(
      [debt(kofi, ama, 500), debt(ama, esi, 500), debt(esi, kofi, 500)],
      [],
    ),
  )
  expect(
    await screen.findByRole('heading', { name: 'All square' }),
  ).toBeVisible()
  const before = await section('Before the plan')
  expect(before.getByText(/cancel each other out/)).toBeVisible()
  expect(items(before)).toHaveLength(3)
})

it('offers another try when the balances cannot be loaded', async () => {
  mockGetError(balancesUrl, errors.rateLimited)
  await openApp(`/groups/${group.id}/balances`)
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(screen.getByRole('button', { name: /again/i })).toBeVisible()
})
