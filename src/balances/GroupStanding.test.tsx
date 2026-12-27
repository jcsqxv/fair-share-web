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
const payment = `${home}/settlements/${settlement.id}`

/** The same payment the other way, from `account` to Kofi. */
const sent = {
  ...settlement,
  payer: settlement.recipient,
  recipient: settlement.payer,
}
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

it('shows what is owed to the person, and by whom', async () => {
  mockGet(balancesUrl, flatBalances)
  await open()
  const own = await block(/^You are owed/)
  expect(own).toHaveTextContent('You are owed GHS 140')
  expect(own).toHaveAttribute('href', balances)
  // What each can settle, not the 60 and 80 from before the plan.
  const unpaid = await block(/^Kofi Mensah Not paid/)
  expect(unpaid).toHaveTextContent('GHS 50')
  expect(unpaid).toHaveAttribute('href', balances)
  expect(await block(/^Esi Boateng Not paid/)).toHaveTextContent('GHS 90')
})

it('shows what the person owes, and leads to paying it', async () => {
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 6240)]))
  await open()
  expect(await block(/^You owe/)).toHaveTextContent('You owe GHS 62.40')
  const unpaid = await block(/^Kofi Mensah Pay You haven’t paid/)
  expect(unpaid).toHaveTextContent('GHS 62.40')
  expect(unpaid).toHaveAttribute('href', `${home}/settle?to=${kofi.userId}`)
})

it('leaves out whoever the plan pays through somebody else', async () => {
  mockGet(
    balancesUrl,
    balancesOf(
      [debt(kofi, ama, 9000), debt(ama, esi, 2550)],
      [pays(kofi, ama, 6450), pays(kofi, esi, 2550)],
    ),
  )
  const region = await open()
  expect(await block(/^You are owed/)).toHaveTextContent('GHS 64.50')
  expect(await block(/^Kofi Mensah/)).toHaveTextContent('GHS 64.50')
  expect(region).not.toHaveTextContent('Esi Boateng')
})

it('shows decimals on every block when one of them needs them', async () => {
  mockGet(
    balancesUrl,
    balancesOf([debt(kofi, ama, 9000), debt(esi, ama, 2550)]),
  )
  await open()
  expect(await block(/^Kofi Mensah/)).toHaveTextContent('GHS 90.00')
  expect(await block(/^Esi Boateng/)).toHaveTextContent('GHS 25.50')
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

const crowd = (count: number) =>
  Array.from({ length: count }, (_, n) => ({
    ...yaw,
    userId: `person-${n}`,
    displayName: `Person ${n}`,
  }))

it('shows three people, each with a block of their own', async () => {
  mockGet(
    balancesUrl,
    balancesOf(crowd(3).map((person, n) => debt(person, ama, 1000 + n))),
  )
  const region = await open()
  await block(/^Person 0 Not paid/)
  expect(within(region).getAllByRole('link')).toHaveLength(4)
})

it('puts everyone after the second in one block when there are more', async () => {
  mockGet(
    balancesUrl,
    balancesOf(crowd(23).map((person, n) => debt(person, ama, 1000 + n))),
  )
  const region = await open()
  const rest = await block(/^21 more/)
  // From 10.00 to 10.20.
  expect(rest).toHaveTextContent('21 more Not paid GHS 212.10')
  expect(rest).toHaveAttribute('href', balances)
  expect(within(region).getAllByRole('link')).toHaveLength(4)
})

it('says so when the person owes the rest', async () => {
  mockGet(
    balancesUrl,
    balancesOf(crowd(4).map((person) => debt(ama, person, 1000))),
  )
  await open()
  expect(await block(/^2 more/)).toHaveTextContent('2 more You owe them GHS 20')
})

it('asks to check a payment, and puts whoever made it first', async () => {
  mockGet(
    balancesUrl,
    balancesOf([
      debt(esi, ama, 9000),
      ...crowd(2).map((person) => debt(person, ama, 8000)),
      debt(kofi, ama, 5000),
    ]),
  )
  mockGet(paymentsUrl, pageOf([settlement]))
  const region = await open()
  const claim = await block(/^Kofi Mensah Check Says it’s paid/)
  expect(claim).toHaveTextContent('GHS 50')
  expect(claim).toHaveAttribute('href', payment)
  expect(within(region).getAllByRole('link')[1]).toBe(claim)
})

it('says how much was paid when it isn’t what they owe', async () => {
  mockGet(balancesUrl, balancesOf([debt(kofi, ama, 9050)]))
  mockGet(paymentsUrl, pageOf([settlement]))
  await open()
  expect(await block(/^Kofi Mensah Check Says 50 is paid/)).toHaveTextContent(
    'GHS 90.50',
  )
})

it('says a payment of the person’s own waits for an answer', async () => {
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 5000)]))
  mockGet(paymentsUrl, pageOf([sent]))
  await open()
  const waiting = await block(/^Kofi Mensah Waiting for an answer/)
  expect(waiting).toHaveAttribute('href', payment)
  expect(waiting).not.toHaveTextContent('Pay')
})

it('asks the person to fix their payment that didn’t arrive', async () => {
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 5000)]))
  mockGet(paymentsUrl, pageOf([{ ...sent, ...disputed }]))
  await open()
  expect(await block(/^Kofi Mensah Fix Didn’t arrive/)).toHaveAttribute(
    'href',
    payment,
  )
})

it('leaves fixing to whoever made the payment', async () => {
  mockGet(balancesUrl, balancesOf([debt(kofi, ama, 5000)]))
  mockGet(paymentsUrl, pageOf([{ ...settlement, ...disputed }]))
  await open()
  const missing = await block(/^Kofi Mensah Didn’t arrive/)
  expect(missing).toHaveAttribute('href', payment)
  expect(missing).not.toHaveTextContent('Fix')
})

it('goes by the last payment between two people', async () => {
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 5000)]))
  mockGet(
    paymentsUrl,
    pageOf([
      { ...sent, id: 'later', status: 'CONFIRMED' },
      { ...sent, ...disputed },
    ]),
  )
  await open()
  expect(await block(/^Kofi Mensah Pay You haven’t paid/)).toBeVisible()
})

it('asks for the person’s own payments, without cancelled ones', async () => {
  let asked = new URL('http://none')
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 5000)]))
  mockGet(paymentsUrl, (url) => {
    asked = url
    return pageOf([])
  })
  await open()
  await block(/^Kofi Mensah Pay You haven’t paid/)
  expect(asked.searchParams.getAll('status')).toEqual([
    'PENDING',
    'CONFIRMED',
    'DISPUTED',
  ])
  expect(asked.searchParams.get('userId')).toBe(ama.userId)
})

it('doesn’t offer to pay before it knows what was paid', async () => {
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 5000)]))
  mockGetError(paymentsUrl, errors.rateLimited)
  await open()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t load the payments',
  )
  const unknown = await block(/^Kofi Mensah You owe/)
  expect(unknown).toHaveAttribute('href', balances)
  expect(unknown).not.toHaveTextContent('Pay')
})

it('asks for nothing in an archived group', async () => {
  mockGet('/api/v1/groups/{groupId}', { ...group, status: 'ARCHIVED' })
  mockGet(
    balancesUrl,
    balancesOf([debt(ama, kofi, 5000), debt(ama, esi, 1000)]),
  )
  mockGet(paymentsUrl, pageOf([{ ...sent, ...disputed }]))
  const region = await open()
  await block(/^Kofi Mensah Didn’t arrive/)
  expect(await block(/^Esi Boateng You haven’t paid/)).toHaveAttribute(
    'href',
    balances,
  )
  expect(region).not.toHaveTextContent(/Pay|Fix/)
})

it('makes each block one stop for the keyboard', async () => {
  mockGet(balancesUrl, flatBalances)
  mockGet(paymentsUrl, pageOf([settlement]))
  await open()
  const own = await block(/^You are owed/)
  await block(/^Kofi Mensah Check Says it’s paid/)
  own.focus()
  await userEvent.tab()
  expect(document.activeElement).toHaveTextContent(/^Kofi Mensah/)
  await userEvent.tab()
  expect(document.activeElement).toHaveTextContent(/^Esi Boateng/)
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
      {
        ...sent,
        ...disputed,
        id: 'missing',
        recipient: { id: esi.userId, displayName: esi.displayName },
      },
    ]),
  )
  await open()
  expect(await countOnTab()).toHaveAccessibleName(
    'Balances 2 payments need you',
  )
})

it('doesn’t count a payment that has nothing left to fix', async () => {
  mockGet(paymentsUrl, pageOf([{ ...sent, ...disputed }]))
  await open()
  const tabs = screen.getByRole('navigation', { name: group.name })
  expect(
    await within(tabs).findByRole('link', { name: 'Balances' }),
  ).toBeVisible()
})
