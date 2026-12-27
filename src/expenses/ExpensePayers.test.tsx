import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import { ama, esi, expenseDetail, group, kofi } from '@/test/data'
import { mockDelete, mockGet, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/expenses/{expenseId}'
const proofUrl = `${url}/payers/{userId}/proof` as const
const page = `/groups/${group.id}/expenses/taxi`

const taxi = expenseDetail('Taxi', {
  amount: 200,
  paid: [
    [ama, 100],
    [kofi, 100],
  ],
  shares: [[esi, 200]],
})
/** The same, with proof from one of the payers. */
const withProof = (from: typeof kofi) => ({
  ...taxi,
  payers: taxi.payers.map((payer) =>
    payer.userId === from.userId
      ? { ...payer, proofUrl: 'http://files.test/proof.jpg?signature=1' }
      : payer,
  ),
})
const notAdmin = {
  ...group,
  activeMembers: [{ ...ama, role: 'MEMBER' as const }, kofi, esi],
}

const photo = () => new File(['x'], 'a.jpg', { type: 'image/jpeg' })

beforeEach(() => mockGroup())

const open = async (expense = taxi, inGroup = group) => {
  mockGet(url, expense)
  mockGet('/api/v1/groups/{groupId}', inGroup)
  await openApp(page)
  await screen.findByRole('heading', { level: 1, name: 'Taxi' })
}
const row = (name: string) => {
  const section = screen.getByRole('region', { name: /people paid/ })
  const item = within(section).getByText(name).closest('li')
  return within(item!)
}

it('adds proof to the payer it is for', async () => {
  await open()
  expect(row('Kofi Mensah').getByText('No proof added')).toBeVisible()
  const sent = mockPost(proofUrl, withProof(kofi))
  mockGet(url, withProof(kofi))
  await userEvent.upload(
    screen.getByLabelText('Add proof for Kofi Mensah'),
    photo(),
  )
  expect(await row('Kofi Mensah').findByText('With proof')).toBeVisible()
  expect(row('You').getByText('No proof added')).toBeVisible()
  expect(sent[0]?.path).toMatch(`/payers/${kofi.userId}/proof`)
  expect(sent[0]?.body).toMatchObject({ file: 'image/jpeg' })
})

it('shows, replaces and removes it', async () => {
  await open(withProof(ama))
  await userEvent.click(screen.getByRole('button', { name: 'See your proof' }))
  const viewer = await screen.findByRole('dialog')
  expect(
    within(viewer).getByRole('img', { name: 'Your proof of payment' }),
  ).toBeVisible()
  await userEvent.keyboard('{Escape}')
  expect(screen.getByLabelText('Replace your proof')).toBeEnabled()

  const sent = mockDelete(proofUrl, 'deleted')
  await userEvent.click(
    screen.getByRole('button', { name: 'Remove your proof' }),
  )
  mockGet(url, taxi)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Remove photo' }),
  )
  expect(await row('You').findByText('No proof added')).toBeVisible()
  expect(sent[0]?.path).toMatch(`/payers/${ama.userId}/proof`)
})

it('keeps a failure with its payer', async () => {
  await open()
  mockPost(proofUrl, 'no connection')
  await userEvent.upload(
    screen.getByLabelText('Add proof for your payment'),
    photo(),
  )
  expect(await row('You').findByRole('alert')).toHaveTextContent(
    'That photo didn’t upload.',
  )
  expect(screen.getAllByRole('alert')).toHaveLength(1)
})

it('explains when an edit took the payer off', async () => {
  await open()
  mockPost(proofUrl, {
    status: 404,
    code: 'PAYER_NOT_FOUND',
    message: `User with ID ${kofi.userId} did not pay towards this expense`,
    details: [],
  })
  await userEvent.upload(
    screen.getByLabelText('Add proof for Kofi Mensah'),
    photo(),
  )
  const alert = await row('Kofi Mensah').findByRole('alert')
  expect(alert).toHaveTextContent('no longer listed as having paid')
  mockGet(url, {
    ...taxi,
    payers: taxi.payers.filter(({ userId }) => userId === ama.userId),
  })
  await userEvent.click(
    within(alert).getByRole('button', { name: 'Show the latest' }),
  )
  await waitFor(() => expect(screen.queryByText('Kofi Mensah')).toBeNull())
})

it('lets members change their own only, and see the others’', async () => {
  await open(withProof(kofi), notAdmin)
  expect(screen.getByLabelText('Add proof for your payment')).toBeEnabled()
  expect(
    screen.getByRole('button', { name: 'See Kofi Mensah’s proof' }),
  ).toBeVisible()
  expect(screen.queryByLabelText('Replace Kofi Mensah’s proof')).toBeNull()
  expect(
    screen.queryByRole('button', { name: 'Remove Kofi Mensah’s proof' }),
  ).toBeNull()
})

it('lets nobody change it in an archived group', async () => {
  await open(taxi, { ...group, status: 'ARCHIVED' })
  expect(screen.queryByLabelText(/^Add proof/)).toBeNull()
})

it('warns before an edit deletes someone’s proof', async () => {
  mockGet(url, withProof(kofi))
  await openApp(`${page}/edit`)
  const warning = () => screen.queryByText(/^Saving deletes/)
  const paid = await screen.findByRole('textbox', { name: 'Kofi Mensah' })
  expect(warning()).toBeNull()

  // Not yet, as the payments don't add up while they are typed.
  await userEvent.clear(paid)
  expect(warning()).toBeNull()
  const own = screen.getByRole('textbox', { name: 'You' })
  await userEvent.clear(own)
  await userEvent.type(own, '2.00')
  expect(warning()).toHaveTextContent(
    'Saving deletes Kofi Mensah’s proof of payment',
  )

  await userEvent.click(screen.getByRole('radio', { name: 'One person' }))
  await userEvent.selectOptions(screen.getByLabelText('Paid by'), 'Kofi Mensah')
  expect(warning()).toBeNull()
})
