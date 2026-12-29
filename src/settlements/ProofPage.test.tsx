import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { ama, balancesOf, debt, group, kofi, payment } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/settlements/{settlementId}'
const home = `/groups/${group.id}`
const refused = payment(ama, kofi, {
  status: 'DISPUTED',
  amount: 4000,
  settledAt: '2026-12-22',
  note: 'MoMo',
  disputeReason: 'Nothing came in.\nWas it my old number?',
})
const page = `${home}/settlements/${refused.id}`
const waiting = payment(ama, kofi, { amount: 4000 })

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date('2026-12-26T12:00:00Z'),
    toFake: ['Date'],
  })
  mockGroup()
  mockGet(url, refused)
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf([debt(ama, kofi, 6240)]),
  )
})
afterEach(() => {
  vi.useRealTimers()
})

const reference = () => screen.findByLabelText('Reference, like a MoMo ID')
const send = () => screen.getByRole('button', { name: 'Send new proof' })

it('sends new proof of the same payment', async () => {
  const sent = mockPost(`${url}/proof`, waiting)
  const router = await openApp(`${page}/proof`)
  await userEvent.type(await reference(), ' MP2 ')
  expect(screen.getByRole('banner')).toHaveTextContent('New proof for Kofi')
  expect(
    screen.getByText(/Nothing came in\.\s+Was it my old number\?/),
  ).toBeVisible()
  // The amount is shown, and there is no field for it.
  expect(screen.getByRole('main')).toHaveTextContent(/GHS\s40\.00/)
  expect(screen.queryByLabelText('You paid Kofi')).toBeNull()
  expect(
    screen.getByRole('button', { name: 'Paid on 22 December' }),
  ).toBeVisible()

  mockGet(url, waiting)
  await userEvent.click(send())
  await waitFor(() => expect(router.state.location.pathname).toBe(page))
  expect(sent).toEqual([
    {
      path: `/api/v1${page}/proof`,
      key: expect.stringMatching(/^[\da-f-]{36}$/) as string,
      body: { settledAt: '2026-12-22', note: 'MoMo', proofReference: 'MP2' },
    },
  ])
  expect(await screen.findByText('Sent to Kofi')).toBeInTheDocument()
})

it('sends a photo as a part beside the rest', async () => {
  const sent = mockPost(`${url}/proof`, waiting)
  await openApp(`${page}/proof`)
  await reference()
  await userEvent.upload(
    screen.getByLabelText('Add a photo'),
    new File(['photo'], 'transfer.png', { type: 'image/png' }),
  )
  await userEvent.click(send())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toEqual({
    settlement: 'application/json',
    proof: 'image/png',
  })
})

it('keeps what was typed after no answer, and sends the same key', async () => {
  const lost = mockPost(`${url}/proof`, 'no connection')
  await openApp(`${page}/proof`)
  await userEvent.type(await reference(), 'MP2')
  await userEvent.click(send())
  const alert = await screen.findByRole('alert')
  expect(await reference()).toHaveValue('MP2')
  const sent = mockPost(`${url}/proof`, waiting)
  await userEvent.click(
    within(alert).getByRole('button', { name: 'Try again' }),
  )
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent).toEqual(lost)
})

it('asks before it throws away what was typed', async () => {
  const router = await openApp(`${page}/proof`)
  await userEvent.type(await reference(), 'MP2')
  await userEvent.click(screen.getByRole('link', { name: 'Cancel' }))
  expect(
    await screen.findByRole('alertdialog', { name: 'Leave without saving?' }),
  ).toBeVisible()
  expect(router.state.location.pathname).toBe(`${page}/proof`)
})

it('offers to cancel it and record a new one when less is owed', async () => {
  mockPost(`${url}/proof`, {
    ...errors.exceedsBalance,
    details: [{ field: 'maximum', message: '3000' }],
  })
  const router = await openApp(`${page}/proof`)
  await userEvent.type(await reference(), 'MP2')
  await userEvent.click(send())
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(
    /payment is GHS\s40\.00, but by now you can pay Kofi at most GHS\s30\.00/,
  )
  expect(alert).toHaveFocus()

  const cancelled = payment(ama, kofi, { status: 'CANCELLED' })
  const sent = mockPost(`${url}/cancel`, cancelled)
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf([debt(ama, kofi, 3000)]),
  )
  await userEvent.click(
    screen.getByRole('button', { name: 'Cancel it and record a new one' }),
  )
  expect(sent).toHaveLength(0)
  mockGet(url, cancelled)
  await userEvent.click(
    screen.getByRole('button', { name: 'Cancel the payment' }),
  )
  await waitFor(() =>
    expect(router.state.location.pathname).toBe(`${home}/settle`),
  )
  expect(sent).toHaveLength(1)
  expect(await reference()).toHaveValue('MP2')
  await waitFor(() =>
    expect(screen.getByLabelText('You paid Kofi')).toHaveValue('30.00'),
  )
})

it('only offers to cancel it when nothing is owed', async () => {
  mockPost(`${url}/proof`, {
    ...errors.exceedsBalance,
    details: [{ field: 'maximum', message: '0' }],
  })
  await openApp(`${page}/proof`)
  await userEvent.type(await reference(), 'MP2')
  await userEvent.click(send())
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'by now you have nothing to pay Kofi',
  )
  expect(
    screen.getByRole('button', { name: 'Cancel this payment' }),
  ).toBeVisible()
})

it('keeps the form when the payment changed but still takes proof', async () => {
  mockPost(`${url}/proof`, errors.paymentChanged)
  await openApp(`${page}/proof`)
  await userEvent.type(await reference(), 'MP2')
  await userEvent.click(send())
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This payment changed in the meantime',
  )
  expect(await reference()).toHaveValue('MP2')
})

it('says how it stands when it was confirmed meanwhile', async () => {
  mockPost(`${url}/proof`, errors.alreadyAnswered)
  await openApp(`${page}/proof`)
  await userEvent.type(await reference(), 'MP2')
  mockGet(url, payment(ama, kofi, { status: 'CONFIRMED' }))
  await userEvent.click(send())
  expect(await screen.findByText(/^You paid Kofi\. It needs no/)).toBeVisible()
  expect(screen.getByRole('link', { name: 'See the payment' })).toHaveAttribute(
    'href',
    page,
  )
})

it('has no form for a closed payment', async () => {
  mockGet(url, payment(ama, kofi, { status: 'DISPUTED', open: false }))
  await openApp(`${page}/proof`)
  expect(await screen.findByText(/It’s closed, so it takes no/)).toBeVisible()
})

it('tells anyone but the payer that only the payer can send it', async () => {
  mockGet(url, payment(kofi, ama))
  await openApp(`${page}/proof`)
  expect(
    await screen.findByText('Only Kofi can send new proof of this payment.'),
  ).toBeVisible()
})
