import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import {
  ama,
  balancesOf,
  currencies,
  debt,
  esi,
  group,
  kofi,
  invite,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'
import { forgetDecimals, rememberDecimals } from './decimals'

const url = '/api/v1/currencies/supported'
const home = `/groups/${group.id}`
const only = (code: string, decimals: number) => [
  { code, decimals, name: code, endDate: '2026-12-25' },
]

beforeEach(() => {
  mockGroup()
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf([debt(kofi, ama, 5050), debt(esi, ama, 9000)]),
  )
  // A first visit.
  localStorage.clear()
  forgetDecimals()
})
afterEach(() => vi.restoreAllMocks())

/** What an earlier visit left in the browser. */
const visitBefore = (list = currencies) => {
  rememberDecimals(list)
  forgetDecimals()
}
const amounts = () => screen.findByRole('region', { name: 'To settle' })

it('counts amounts the way the API says, whatever that is', async () => {
  mockGet(url, only('GHS', 3))
  await openApp(`${home}/balances`)
  expect(await amounts()).toHaveTextContent('GHS 5.050')
})

it('waits for the list on a first visit', async () => {
  let answer = () => {}
  const waits = new Promise<void>((resolve) => (answer = resolve))
  const { fetch } = globalThis
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (...args) => {
    const [request] = args
    if (request instanceof Request && request.url.endsWith('/supported')) {
      await waits
    }
    return fetch(...args)
  })
  await openApp(`${home}/balances`)
  expect(await screen.findByText('Loading the currencies…')).toBeVisible()
  expect(
    await screen.findByRole('heading', { level: 1, name: group.name }),
  ).toBeVisible()
  expect(document.body).not.toHaveTextContent(/GHS\s*\d/)
  answer()
  expect(await amounts()).toHaveTextContent('GHS 50.50')
})

it('says so when the list cannot be loaded, and tries again', async () => {
  mockGetError(url, { ...errors.rateLimited, retryAfter: 0 })
  await openApp(`${home}/balances`)
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(document.body).not.toHaveTextContent(/GHS\s*\d/)

  mockGet(url, currencies)
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await amounts()).toHaveTextContent('GHS 50.50')
})

it('goes on with what an earlier visit saved', async () => {
  visitBefore()
  mockGetError(url, errors.rateLimited)
  await openApp(`${home}/balances`)
  expect(await amounts()).toHaveTextContent('GHS 50.50')
  expect(screen.queryByRole('alert')).toBeNull()
})

it('puts a newer answer in place of what was saved', async () => {
  visitBefore()
  mockGet(url, only('GHS', 0))
  await openApp(`${home}/balances`)
  await waitFor(async () =>
    expect(await amounts()).toHaveTextContent('GHS 5,050'),
  )
})

it('keeps a currency the API no longer lists', async () => {
  visitBefore()
  mockGet(url, only('USD', 2))
  await openApp(`${home}/balances`)
  expect(await amounts()).toHaveTextContent('GHS 50.50')
})

it('shows no amount in a currency it never heard of', async () => {
  mockGet(url, only('USD', 2))
  await openApp(`${home}/balances`)
  expect(await amounts()).toHaveTextContent('GHS amount unavailable')
  expect(document.body).not.toHaveTextContent('50')
})

it.each([
  ['not JSON', '{'],
  ['something else', '"GHS"'],
  ['nothing', 'null'],
  ['decimals that cannot be', '{"GHS":"2"}'],
  ['negative decimals', '{"GHS":-1}'],
])('asks the API when the saved copy is %s', async (_, saved) => {
  visitBefore()
  localStorage.setItem(localStorage.key(0)!, saved)
  mockGet(url, currencies)
  await openApp(`${home}/balances`)
  expect(await amounts()).toHaveTextContent('GHS 50.50')
})

it('works when the browser keeps nothing', async () => {
  const refuse = () => {
    throw new DOMException('Not allowed', 'SecurityError')
  }
  vi.spyOn(globalThis, 'localStorage', 'get').mockReturnValue({
    ...localStorage,
    getItem: refuse,
    setItem: refuse,
  })
  await openApp(`${home}/balances`)
  expect(await amounts()).toHaveTextContent('GHS 50.50')
})

it.each(['/account', '/notifications', '/join/abc'])(
  'lets %s open without the list',
  async (path) => {
    mockGetError(url, errors.rateLimited)
    mockGet('/api/v1/invites/{code}', invite)
    await openApp(path)
    expect(await screen.findByRole('heading', { level: 1 })).toBeVisible()
    expect(screen.queryByRole('alert')).toBeNull()
  },
)
