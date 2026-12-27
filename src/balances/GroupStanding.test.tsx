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

beforeEach(() => mockGroup())

const open = async () => {
  await openApp(home)
  return screen.findByRole('region', { name: 'Balances' })
}

it('shows what is owed to the person, and by whom', async () => {
  mockGet(balancesUrl, flatBalances)
  const region = await open()
  expect(region).toHaveTextContent('You are owedGHS 140From 2 people')
  // What each can settle, not the 60 and 80 from before the plan.
  expect(region).toHaveTextContent('Kofi MensahOwes youGHS 50')
  expect(region).toHaveTextContent('Esi BoatengOwes youGHS 90')
})

it('shows what the person owes, and to whom', async () => {
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 6240)]))
  const region = await open()
  expect(region).toHaveTextContent('You oweGHS 62.40To Kofi Mensah')
  expect(region).toHaveTextContent('Kofi MensahYou oweGHS 62.40')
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
  expect(region).toHaveTextContent('You are owedGHS 64.50From Kofi Mensah')
  expect(region).toHaveTextContent('Kofi MensahOwes youGHS 64.50')
  expect(region).not.toHaveTextContent('Esi Boateng')
})

it('shows decimals on every block when one of them needs them', async () => {
  mockGet(
    balancesUrl,
    balancesOf([debt(kofi, ama, 9000), debt(esi, ama, 2550)]),
  )
  const region = await open()
  expect(region).toHaveTextContent('Kofi MensahOwes youGHS 90.00')
  expect(region).toHaveTextContent('Esi BoatengOwes youGHS 25.50')
})

it('says so when nobody owes anything', async () => {
  const region = await open()
  expect(region).toHaveTextContent('You’re square')
  expect(region).not.toHaveTextContent('GHS')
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
  expect(region).toHaveTextContent('You’re square')
  expect(within(region).queryAllByRole('listitem')).toHaveLength(0)
})

it('keeps at most five people, and the rest in one line', async () => {
  const people = Array.from({ length: 7 }, (_, n) => ({
    ...yaw,
    userId: `person-${n}`,
    displayName: `Person ${n}`,
  }))
  mockGet(
    balancesUrl,
    balancesOf(people.map((person, n) => debt(person, ama, 1000 + n))),
  )
  const region = await open()
  expect(within(region).getAllByRole('listitem')).toHaveLength(5)
  const rest = within(region).getByRole('link', { name: /^2 more owe you/ })
  expect(rest).toHaveTextContent('GHS 20.01 altogether')
  expect(rest).toHaveAttribute('href', `${home}/balances`)
})

it('leads from a person’s block to the payment they made', async () => {
  mockGet(
    balancesUrl,
    balancesOf([debt(kofi, ama, 5000), debt(esi, ama, 9000)]),
  )
  mockGet(paymentsUrl, pageOf([settlement]))
  const region = await open()
  const review = await within(region).findByRole('link', { name: /Review/ })
  expect(review).toHaveAccessibleName('Review Kofi Mensah’s payment')
  expect(review).toHaveAttribute('href', `${home}/settlements/${settlement.id}`)
  expect(region).toHaveTextContent('Kofi MensahSays paidGHS 50')
})

it('shows the amount paid when it isn’t what they owe', async () => {
  mockGet(balancesUrl, balancesOf([debt(kofi, ama, 9000)]))
  mockGet(paymentsUrl, pageOf([settlement]))
  await open()
  expect(await screen.findByText(/^Says paid/)).toHaveTextContent(
    'Says paid GHS 50.00',
  )
})

it('puts several payments in one line', async () => {
  mockGet(
    balancesUrl,
    balancesOf([debt(kofi, ama, 5000), debt(esi, ama, 9000)]),
  )
  mockGet(
    paymentsUrl,
    pageOf([
      settlement,
      {
        ...settlement,
        id: 'other',
        payer: { id: esi.userId, displayName: esi.displayName },
      },
    ]),
  )
  const region = await open()
  const review = await within(region).findByRole('link', {
    name: 'Review 2 payments',
  })
  expect(review).toHaveAttribute('href', `${home}/settlements`)
  expect(region).toHaveTextContent(
    'Kofi Mensah and Esi Boateng say they’ve paid',
  )
})

it('shows a payment from someone who owes nothing', async () => {
  mockGet(paymentsUrl, pageOf([settlement]))
  const region = await open()
  expect(
    await within(region).findByRole('link', { name: 'Review payment' }),
  ).toHaveAttribute('href', `${home}/settlements/${settlement.id}`)
  expect(region).toHaveTextContent('Kofi Mensah says they’ve paid GHS 50.00')
})

it('keeps saying the person owes someone who also paid them', async () => {
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 7000)]))
  mockGet(paymentsUrl, pageOf([settlement]))
  const region = await open()
  await within(region).findByRole('link', { name: 'Review payment' })
  expect(region).toHaveTextContent('Kofi MensahYou oweGHS 70')
})

it('asks only for payments that wait, and ignores those the person made', async () => {
  let asked = new URL('http://none')
  mockGet(balancesUrl, balancesOf([debt(ama, kofi, 5000)]))
  mockGet(paymentsUrl, (url) => {
    asked = url
    return pageOf([
      {
        ...settlement,
        payer: settlement.recipient,
        recipient: settlement.payer,
      },
    ])
  })
  const region = await open()
  expect(asked.searchParams.get('status')).toBe('PENDING')
  expect(asked.searchParams.get('userId')).toBe(ama.userId)
  expect(within(region).queryByRole('link', { name: /Review/ })).toBeNull()
})

it('keeps the balances when the payments cannot be loaded', async () => {
  mockGet(balancesUrl, balancesOf([debt(kofi, ama, 5000)]))
  mockGetError(paymentsUrl, errors.rateLimited)
  const region = await open()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t check for payments to you',
  )
  expect(region).toHaveTextContent('You are owedGHS 50')
})

it('offers another try when the balances cannot be loaded', async () => {
  mockGetError(balancesUrl, errors.rateLimited)
  await openApp(home)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t load the balances',
  )
})

it('names the members’ shapes for screen readers', async () => {
  await openApp(home)
  const list = await screen.findByRole('list', { name: 'Members' })
  expect(
    within(list)
      .getAllByRole('listitem')
      .map((item) => item.textContent),
  ).toEqual(['Ama Owusu', 'Kofi Mensah', 'Esi Boateng'])
})
