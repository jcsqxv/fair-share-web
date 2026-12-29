import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import {
  ama,
  balancesOf,
  debt,
  esi,
  group,
  kofi,
  pageOf,
  payment as paymentOf,
  settlement,
  step,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/settlements/{settlementId}'
const home = `/groups/${group.id}`

const answered = paymentOf(kofi, ama, {
  status: 'CONFIRMED',
  resolvedAt: '2026-12-26T12:00:00Z',
})
const mine = paymentOf(ama, kofi)
const reason = 'I can’t see it in my MoMo.'
const disputed = {
  status: 'DISPUTED' as const,
  disputeReason: reason,
  resolvedAt: '2026-12-26T12:00:00Z',
}
const refused = paymentOf(ama, kofi, disputed)

beforeEach(() => {
  mockGroup()
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf([debt(kofi, ama, 7500)]),
  )
})

const open = async (payment = settlement as typeof mine) => {
  mockGet(url, payment)
  await openApp(`${home}/settlements/${payment.id}`)
  return screen.findByRole('heading', { level: 1 })
}
const button = (name: string) => screen.getByRole('button', { name })
const fact = (term: string | RegExp) => screen.getByText(term).nextSibling

it('asks the recipient whether it arrived, with the proof', async () => {
  expect(await open({ ...settlement, note: 'MoMo' })).toHaveTextContent(
    'Did this arrive from Kofi?',
  )
  expect(screen.getByRole('main')).toHaveTextContent(/GHS\s50\.00/)
  expect(screen.getByRole('region', { name: 'Proof' })).toHaveTextContent(
    'MP261226',
  )
  expect(fact('Note')).toHaveTextContent('MoMo')
  expect(await screen.findByText('After this, Kofi owes you')).toBeVisible()
  expect(fact('After this, Kofi owes you')).toHaveTextContent('25.00')
  expect(document.title).toBe('Kofi’s payment - FairShare')
})

it('says that confirming is final, then shows it and the new balances', async () => {
  const heading = await open()
  const sent = mockPost(`${url}/confirm`, answered)
  await userEvent.click(button('It arrived'))
  const dialog = await screen.findByRole('alertdialog')
  expect(dialog).toHaveTextContent('This can’t be undone')
  expect(sent).toHaveLength(0)

  mockGet(url, answered)
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Yes, it arrived' }),
  )
  await waitFor(() => expect(heading).toHaveTextContent('Kofi paid you'))
  expect(sent).toHaveLength(1)
  await waitFor(() => expect(heading).toHaveFocus())
  expect(screen.queryByRole('button', { name: 'It arrived' })).toBeNull()
})

it('is gone from the group’s first page once it’s confirmed', async () => {
  mockGet('/api/v1/groups/{groupId}/settlements', pageOf([settlement]))
  mockGet(url, settlement)
  const router = await openApp(home)
  await userEvent.click(
    await screen.findByRole('link', { name: /^Kofi says they paid you/ }),
  )
  mockPost(`${url}/confirm`, answered)
  await userEvent.click(
    await screen.findByRole('button', { name: 'It arrived' }),
  )
  mockGet('/api/v1/groups/{groupId}/settlements', pageOf([]))
  mockGet(url, answered)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Yes, it arrived' }),
  )
  await screen.findByRole('heading', { name: /^Kofi paid you/ })
  await act(() => router.navigate(home))
  await screen.findByRole('link', { name: /^You are owed/ })
  await waitFor(() =>
    expect(screen.queryByRole('link', { name: /they paid you/ })).toBeNull(),
  )
  expect(screen.getByRole('link', { name: 'Balances' })).toBeVisible()
})

it('tells the payer what is wrong, which the group can read', async () => {
  const heading = await open()
  const nothing = paymentOf(kofi, ama, {
    ...disputed,
    disputeReason: 'Nothing yet.',
  })
  const sent = mockPost(`${url}/dispute`, nothing)
  await userEvent.click(button('It didn’t arrive'))
  const reason = screen.getByLabelText('Tell Kofi what’s wrong')
  expect(reason).toHaveFocus()
  expect(reason).toHaveAccessibleDescription(
    'Everyone in the group can read it.',
  )

  // The API takes no answer without one.
  await userEvent.click(button('Tell Kofi'))
  expect(reason).toBeInvalid()
  expect(reason).toHaveFocus()
  expect(sent).toHaveLength(0)

  mockGet(url, nothing)
  await userEvent.type(reason, ' Nothing yet. ')
  await userEvent.click(button('Tell Kofi'))
  await waitFor(() =>
    expect(heading).toHaveTextContent('You said Kofi’s payment didn’t arrive'),
  )
  expect(sent[0]?.body).toEqual({ reason: 'Nothing yet.' })
  expect(screen.getByText('“Nothing yet.”')).toBeVisible()
  expect(screen.queryByRole('link', { name: 'Send new proof' })).toBeNull()
})

it('can go back from saying that it didn’t arrive', async () => {
  await open()
  await userEvent.click(button('It didn’t arrive'))
  await userEvent.click(button('Go back'))
  expect(button('It arrived')).toBeVisible()
  expect(screen.queryByLabelText('Tell Kofi what’s wrong')).toBeNull()
})

it('lets the payer cancel while it waits, and asks first', async () => {
  const heading = await open(mine)
  expect(heading).toHaveTextContent('Kofi hasn’t confirmed your payment yet')
  expect(screen.queryByRole('button', { name: 'It arrived' })).toBeNull()
  const cancelled = paymentOf(ama, kofi, { status: 'CANCELLED' })
  const sent = mockPost(`${url}/cancel`, cancelled)
  await userEvent.click(button('Cancel this payment'))
  expect(sent).toHaveLength(0)
  mockGet(url, cancelled)
  await userEvent.click(button('Cancel the payment'))
  await waitFor(() =>
    expect(heading).toHaveTextContent('You cancelled this payment'),
  )
  expect(sent).toHaveLength(1)
})

it('shows the payer why it didn’t arrive, and leads to new proof', async () => {
  expect(await open(refused)).toHaveTextContent(
    'Kofi says your payment didn’t arrive',
  )
  expect(screen.getByText(`“${reason}”`)).toBeVisible()
  expect(screen.getByRole('link', { name: 'Send new proof' })).toHaveAttribute(
    'href',
    `${home}/settlements/${refused.id}/proof`,
  )
  expect(button('Cancel this payment')).toBeVisible()
})

it('lets the recipient say that it arrived after all', async () => {
  const heading = await open(paymentOf(kofi, ama, disputed))
  expect(screen.queryByRole('button', { name: 'It didn’t arrive' })).toBeNull()
  const sent = mockPost(`${url}/confirm`, answered)
  await userEvent.click(button('It arrived after all'))
  const dialog = await screen.findByRole('alertdialog')
  expect(dialog).toHaveAccessibleName(/^Did GHS\s50\.00 arrive from Kofi\?$/)
  expect(sent).toHaveLength(0)
  mockGet(url, answered)
  await userEvent.click(button('Yes, it arrived'))
  await waitFor(() => expect(heading).toHaveTextContent('Kofi paid you'))
})

it('says that a disputed payment is closed, with nothing to do', async () => {
  await open(
    paymentOf(ama, kofi, { ...disputed, open: false, canComment: false }),
  )
  expect(screen.getByText(/^This is closed: you have recorded/)).toBeVisible()
  expect(screen.queryByRole('link', { name: 'Send new proof' })).toBeNull()
  expect(within(screen.getByRole('main')).queryAllByRole('button')).toEqual([])
})

const first = step(kofi, 'PROOF', '2026-12-20T09:00:00Z', {
  proofReference: 'MP1',
  note: 'Rent',
})
const no = step(ama, 'DISPUTE', '2026-12-21T09:00:00Z', {
  disputeReason: reason,
})
const second = step(kofi, 'PROOF', '2026-12-22T09:00:00Z', {
  proofReference: 'MP261226',
})

it('has no history with only the first proof', async () => {
  await open({ ...settlement, history: [second] })
  expect(screen.queryByRole('region', { name: 'What happened' })).toBeNull()
})

it('shows every proof and reason once, oldest first', async () => {
  await open({
    ...settlement,
    // It stays, though the payment waits again.
    disputeReason: reason,
    history: [first, no, second],
  })
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    'Did this arrive from Kofi?',
  )
  const steps = within(
    screen.getByRole('region', { name: 'What happened' }),
  ).getAllByRole('listitem')
  expect(steps).toHaveLength(3)
  expect(steps[0]).toHaveTextContent(/^Kofi sent proof.+Reference: MP1/)
  expect(steps[0]).toHaveTextContent('Note: Rent')
  expect(steps[1]).toHaveTextContent(/^You said it didn’t arrive.+I can’t see/)
  expect(steps[2]).toHaveTextContent(/^Kofi sent new proof/)
  expect(screen.getAllByText('MP261226')).toHaveLength(1)
  expect(screen.getAllByText(`“${reason}”`)).toHaveLength(1)
})

it('doesn’t repeat the reason of a payment that is disputed now', async () => {
  await open({
    ...paymentOf(kofi, ama, disputed),
    history: [{ ...second }, no],
  })
  expect(screen.getAllByText(`“${reason}”`)).toHaveLength(1)
  expect(screen.getAllByText('MP261226')).toHaveLength(1)
})

it('opens the photo of an earlier proof', async () => {
  const photo = 'http://photos.test/first.png?sign=1'
  await open({
    ...settlement,
    history: [
      { ...first, proofReference: null, proofImageUrl: photo },
      no,
      second,
    ],
  })
  await userEvent.click(button('Open the photo'))
  expect(
    within(await screen.findByRole('dialog')).getByRole('img', {
      name: 'Earlier proof of Kofi’s payment',
    }),
  ).toHaveAttribute('src', photo)
})

it.each([
  ['changed meanwhile', errors.paymentChanged, 'changed in the meantime'],
  [
    'is from someone who left',
    errors.formerMemberBalance,
    'has left the group',
  ],
])('puts it plainly when the payment %s', async (_, error, words) => {
  await open()
  mockPost(`${url}/confirm`, error)
  await userEvent.click(button('It arrived'))
  await userEvent.click(button('Yes, it arrived'))
  expect(await screen.findByRole('alert')).toHaveTextContent(words)
})

it('has nothing to do for the rest of the group', async () => {
  expect(
    await open({
      ...paymentOf(kofi, esi),
      canComment: false,
    }),
  ).toHaveTextContent('Esi hasn’t confirmed Kofi’s payment yet')
  expect(fact('From')).toHaveTextContent('Kofi')
  expect(fact('To')).toHaveTextContent('Esi')
  expect(within(screen.getByRole('main')).queryAllByRole('button')).toEqual([])
})

it('can’t be answered in an archived group', async () => {
  mockGet('/api/v1/groups/{groupId}', { ...group, status: 'ARCHIVED' })
  await open({ ...settlement, canConfirm: false, canDispute: false })
  expect(screen.getByText(/^This group is archived/)).toBeVisible()
  expect(screen.queryByRole('button', { name: 'It arrived' })).toBeNull()
})

it('shows how it stands when it was already answered', async () => {
  const heading = await open()
  mockPost(`${url}/confirm`, errors.alreadyAnswered)
  await userEvent.click(button('It arrived'))
  mockGet(url, answered)
  await userEvent.click(button('Yes, it arrived'))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This was already answered, cancelled or closed',
  )
  await waitFor(() => expect(heading).toHaveTextContent('Kofi paid you'))
})

it('keeps the reason when the connection drops', async () => {
  await open()
  mockPost(`${url}/dispute`, 'no connection')
  await userEvent.click(button('It didn’t arrive'))
  await userEvent.type(
    screen.getByLabelText('Tell Kofi what’s wrong'),
    'Nothing yet.',
  )
  await userEvent.click(button('Tell Kofi'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Try again')
  expect(screen.getByLabelText('Tell Kofi what’s wrong')).toHaveValue(
    'Nothing yet.',
  )
})

it('shows a photo, and asks for a new link when that has expired', async () => {
  const photo = (sign: string) => ({
    ...settlement,
    proofType: 'IMAGE' as const,
    proofReference: null,
    proofImageUrl: `http://photos.test/proof.png?sign=${sign}`,
  })
  await open(photo('old') as unknown as typeof mine)
  const image = screen.getByAltText('Proof of Kofi’s payment')
  mockGet(url, photo('new'))
  fireEvent.error(image)
  await waitFor(() =>
    expect(screen.getByAltText('Proof of Kofi’s payment')).toHaveAttribute(
      'src',
      'http://photos.test/proof.png?sign=new',
    ),
  )
})

it('says so when there is no such payment', async () => {
  mockGetError(url, errors.notFound)
  await openApp(`${home}/settlements/none`)
  expect(
    await screen.findByRole('heading', { name: 'We couldn’t find that' }),
  ).toBeVisible()
})
