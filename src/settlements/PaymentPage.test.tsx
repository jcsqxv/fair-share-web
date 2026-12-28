import { fireEvent, screen, waitFor, within } from '@testing-library/react'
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
  settlement,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/settlements/{settlementId}'
const home = `/groups/${group.id}`

const answered = {
  ...settlement,
  status: 'CONFIRMED' as const,
  resolvedAt: '2026-12-26T12:00:00Z',
}
const mine = {
  ...settlement,
  payer: settlement.recipient,
  recipient: settlement.payer,
}
const refused = {
  ...mine,
  status: 'DISPUTED' as const,
  disputeReason: 'I can’t see it in my MoMo.',
  resolvedAt: '2026-12-26T12:00:00Z',
}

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

it('tells the payer what is wrong, which the group can read', async () => {
  const heading = await open()
  const sent = mockPost(`${url}/dispute`, {
    ...answered,
    status: 'DISPUTED',
    disputeReason: 'Nothing yet.',
  })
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

  mockGet(url, {
    ...answered,
    status: 'DISPUTED',
    disputeReason: 'Nothing yet.',
  })
  await userEvent.type(reason, ' Nothing yet. ')
  await userEvent.click(button('Tell Kofi'))
  await waitFor(() =>
    expect(heading).toHaveTextContent('You said this didn’t arrive'),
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
  expect(heading).toHaveTextContent('Waiting for Kofi to check')
  expect(screen.queryByRole('button', { name: 'It arrived' })).toBeNull()
  const cancelled = { ...mine, status: 'CANCELLED' as const }
  const sent = mockPost(`${url}/cancel`, cancelled)
  await userEvent.click(button('Cancel this payment'))
  expect(sent).toHaveLength(0)
  mockGet(url, cancelled)
  await userEvent.click(button('Cancel the payment'))
  await waitFor(() =>
    expect(heading).toHaveTextContent('This payment was cancelled'),
  )
  expect(sent).toHaveLength(1)
})

it('shows the payer why it didn’t arrive, and leads to new proof', async () => {
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf([debt(ama, kofi, 5000)]),
  )
  mockGet('/api/v1/groups/{groupId}/settlements', pageOf([refused]))
  expect(await open(refused)).toHaveTextContent('Kofi says this didn’t arrive')
  expect(screen.getByText('“I can’t see it in my MoMo.”')).toBeVisible()
  expect(
    await screen.findByRole('link', { name: 'Send new proof' }),
  ).toHaveAttribute('href', `${home}/settle?to=${kofi.userId}`)
})

it('offers no new proof when a later payment took its place', async () => {
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf([debt(ama, kofi, 5000)]),
  )
  mockGet(
    '/api/v1/groups/{groupId}/settlements',
    pageOf([{ ...mine, id: 'later' }, refused]),
  )
  await open(refused)
  await waitFor(() =>
    expect(screen.queryByRole('link', { name: 'Send new proof' })).toBeNull(),
  )
})

it('has nothing to do for the rest of the group', async () => {
  expect(
    await open({
      ...settlement,
      recipient: { id: esi.userId, displayName: esi.displayName },
    }),
  ).toHaveTextContent('Waiting for Esi to check')
  expect(fact('From')).toHaveTextContent('Kofi')
  expect(fact('To')).toHaveTextContent('Esi')
  expect(within(screen.getByRole('main')).queryAllByRole('button')).toEqual([])
})

it('can’t be answered in an archived group', async () => {
  mockGet('/api/v1/groups/{groupId}', { ...group, status: 'ARCHIVED' })
  await open()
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
    'This was already answered or cancelled',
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
