import { screen, within } from '@testing-library/react'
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
  payment,
  pays,
  settlement,
  yaw,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const balancesUrl = '/api/v1/groups/{groupId}/balances'
const paymentsUrl = '/api/v1/groups/{groupId}/settlements'
const home = `/groups/${group.id}`
const balances = `${home}/balances`
const toPayment = `${home}/settlements/${settlement.id}`

/** The same payment the other way, from `account` to Kofi. */
const sent = payment(ama, kofi)
const disputed = {
  status: 'DISPUTED',
  disputeReason: 'Nothing came in',
  resolvedAt: '2026-12-26T10:00:00Z',
} as const

beforeEach(() => mockGroup())

const open = async () => {
  await openApp(home)
  return screen.findByRole('region', { name: 'Balances' })
}
const block = (name: RegExp) => screen.findByRole('link', { name })

it('shows one block with what is owed to the person, and by whom', async () => {
  mockGet(balancesUrl, flatBalances)
  const region = await open()
  const own = await block(/^You are owed/)
  // Largest first, from the plan.
  expect(own).toHaveTextContent('You are owed GHS 140 by Esi and Kofi')
  expect(own).toHaveAttribute('href', balances)
  expect(within(region).getAllByRole('link')).toHaveLength(1)
})

it('says with whom when the person owes, and offers to pay', async () => {
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 6240)]))
  await open()
  const own = await block(/^You owe/)
  expect(own).toHaveTextContent('You owe Pay GHS 62.40 to Kofi')
  expect(own).toHaveAttribute('href', balances)
})

const crowd = (count: number) =>
  Array.from({ length: count }, (_, n) => ({
    ...yaw,
    userId: `person-${n}`,
    displayName: `Person${n} Darko`,
  }))

it('counts the others after the first of more than two', async () => {
  mockGet(
    balancesUrl,
    balancesOf(crowd(4).map((person, n) => debt(ama, person, 1000 + n))),
  )
  await open()
  expect(await block(/^You owe/)).toHaveTextContent(
    /to Person3 Darko and 3 others$/,
  )
})

it('opens nothing when nobody owes anything', async () => {
  const region = await open()
  expect(region).toHaveTextContent('You’re square GHS 0')
  expect(within(region).queryByRole('link')).toBeNull()
})

it('says so too when the person’s debts even out', async () => {
  mockGet(
    balancesUrl,
    balancesOf(
      [debt(kofi, ama, 5000), debt(ama, esi, 5000)],
      [pays(kofi, esi, 5000)],
    ),
  )
  const region = await open()
  expect(region).toHaveTextContent('You’re square GHS 0')
  expect(within(region).queryByRole('link')).toBeNull()
})

it('shows a payment to check beside the total', async () => {
  mockGet(balancesUrl, flatBalances)
  mockGet(paymentsUrl, pageOf([settlement]))
  await open()
  const claim = await block(/^Kofi says they paid you Check/)
  expect(claim).toHaveTextContent('GHS 50')
  expect(claim).toHaveAttribute('href', toPayment)
})

it('says a payment of the person’s own waits, without offering to pay', async () => {
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 5000)]))
  mockGet(paymentsUrl, pageOf([sent]))
  await open()
  const waiting = await block(/^Waiting for Kofi to check your payment/)
  expect(waiting).toHaveAttribute('href', toPayment)
  expect(waiting).not.toHaveTextContent('GHS')
  expect(await block(/^You owe/)).not.toHaveTextContent('Pay')
})

it('asks the person to fix their payment that didn’t arrive', async () => {
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 5000)]))
  mockGet(paymentsUrl, pageOf([payment(ama, kofi, disputed)]))
  await open()
  const missing = await block(/^Kofi didn’t get your payment Fix/)
  expect(missing).toHaveTextContent('GHS 50')
  expect(missing).toHaveAttribute('href', toPayment)
})

it('asks once for the payments that can be open, and shows only the own', async () => {
  const asked: URL[] = []
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 5000)]))
  mockGet(paymentsUrl, (url) => {
    asked.push(url)
    return pageOf([payment(kofi, esi), sent])
  })
  await open()
  await block(/^Waiting for Kofi to check your payment/)
  expect(screen.queryByRole('link', { name: /^Waiting for Esi/ })).toBeNull()
  expect(asked).toHaveLength(1)
  expect(asked[0]!.searchParams.getAll('status')).toEqual([
    'PENDING',
    'DISPUTED',
  ])
})

it('doesn’t offer to pay before it knows what was paid', async () => {
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 5000)]))
  mockGetError(paymentsUrl, errors.rateLimited)
  await open()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t load the payments',
  )
  const unknown = await block(/^You owe/)
  expect(unknown).toHaveAttribute('href', balances)
  expect(unknown).not.toHaveTextContent('Pay')
})

it('doesn’t offer to pay in an archived group', async () => {
  mockGet('/api/v1/groups/{groupId}', { ...group, status: 'ARCHIVED' })
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 5000)]))
  await open()
  expect(await block(/^You owe/)).not.toHaveTextContent('Pay')
})

it('makes each block one stop for the keyboard', async () => {
  mockGet(balancesUrl, flatBalances)
  mockGet(paymentsUrl, pageOf([settlement]))
  await open()
  const own = await block(/^You are owed/)
  await block(/^Kofi says they paid you/)
  own.focus()
  await userEvent.tab()
  expect(document.activeElement).toHaveTextContent(/^Kofi/)
})

it('offers another try when the balances cannot be loaded', async () => {
  mockGetError(balancesUrl, errors.rateLimited)
  await openApp(home)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t load the balances',
  )
})

const countOnTab = async () => {
  const tabs = await screen.findByRole('navigation', { name: group.name })
  return within(tabs).findByRole('link', { name: /^Balances \d/ })
}

it('counts a payment to check from someone who owes nothing', async () => {
  mockGet(paymentsUrl, pageOf([settlement]))
  await open()
  expect(await countOnTab()).toHaveAccessibleName(
    'Balances 1 payment needs you',
  )
})

it('counts what the person has to check and to fix, and nothing else', async () => {
  // More than the 50.00 already on its way to Kofi.
  mockGet(balancesUrl, balancesOf([debt(ama, esi, 9000)]))
  mockGet(
    paymentsUrl,
    pageOf([
      settlement,
      // Waits for Kofi, not for the person.
      sent,
      payment(ama, esi, { ...disputed, id: 'missing' }),
    ]),
  )
  await open()
  expect(await countOnTab()).toHaveAccessibleName(
    'Balances 2 payments need you',
  )
})

it('doesn’t count a closed dispute', async () => {
  mockGet(
    paymentsUrl,
    pageOf([payment(ama, kofi, { ...disputed, open: false })]),
  )
  await open()
  const tabs = screen.getByRole('navigation', { name: group.name })
  expect(
    await within(tabs).findByRole('link', { name: 'Balances' }),
  ).toBeVisible()
})
