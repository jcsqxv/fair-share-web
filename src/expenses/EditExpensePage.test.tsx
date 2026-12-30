import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import {
  ama,
  esi,
  expenseDetail,
  groceries,
  group,
  kofi,
  photoBy,
  yaw,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockDelete, mockGet, mockPost, mockPut } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/expenses/{expenseId}'
const home = `/groups/${group.id}`
const page = `${home}/expenses/groceries`

const byKofi = {
  ...groceries,
  createdBy: { id: kofi.userId, displayName: kofi.displayName },
}
/** The group as it is when Kofi is the only admin. */
const notAdmin = {
  ...group,
  activeMembers: [
    { ...ama, role: 'MEMBER' as const },
    { ...kofi, role: 'ADMIN' as const },
    esi,
  ],
}

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date('2026-12-26T12:00:00Z'),
    toFake: ['Date'],
  })
  mockGroup()
})
afterEach(() => {
  vi.useRealTimers()
})

const title = () => screen.findByLabelText('What for?')
const row = (label: string) =>
  screen.getByRole('button', { name: new RegExp(`^${label} `) })
const save = () =>
  userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

it('starts from the saved expense, and sends all of it', async () => {
  const uneven = expenseDetail('Groceries', {
    amount: 10000,
    category: 'Food',
    notes: 'With soap',
    paid: [[kofi, 10000]],
    shares: [
      [ama, 3333],
      [esi, 3334],
      [kofi, 3333],
    ],
  })
  mockGet(url, uneven)
  const sent = mockPut(url, { ...uneven, version: 2 })
  const router = await openApp(page)
  await userEvent.click(await screen.findByRole('link', { name: 'Edit' }))
  expect(await title()).toHaveValue('Groceries')
  expect(screen.getByLabelText('How much?')).toHaveValue('100.00')
  expect(row('Paid by')).toHaveAccessibleName('Paid by Kofi')
  expect(row('Category')).toHaveAccessibleName('Category Food')
  expect(row('Note')).toHaveAccessibleName('Note With soap')
  await userEvent.type(await title(), ' and more')
  await save()

  await waitFor(() => expect(router.state.location.pathname).toBe(page))
  expect(sent.map(({ body }) => body)).toEqual([
    {
      title: 'Groceries and more',
      amount: 10000,
      currency: 'GHS',
      expenseDate: '2026-12-26',
      category: 'Food',
      notes: 'With soap',
      payers: [{ userId: kofi.userId }],
      splitType: 'EQUAL',
      // Esi first, so that the extra pesewa stays with Esi.
      splits: [esi, ama, kofi].map(({ userId }) => ({ userId })),
      version: 1,
    },
  ])

  await screen.findByText('Changes saved')
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(sent).toHaveLength(2))
  expect(sent[1]?.body).toEqual({
    ...(sent[0]?.body as object),
    title: 'Groceries',
    version: 2,
  })
})

it('shows what changed on the page it goes back to', async () => {
  await openApp(page)
  await userEvent.click(await screen.findByRole('link', { name: 'Edit' }))
  await title()
  const changed = { ...groceries, title: 'Food' }
  mockPut(url, changed)
  mockGet(url, changed)
  await save()
  expect(await screen.findByRole('heading', { name: 'Food' })).toBeVisible()
})

it('starts from the latest version, not one seen earlier', async () => {
  await openApp(page)
  await screen.findByRole('heading', { name: 'Groceries' })
  // Long enough to ask again, and short of when the test's token runs out.
  vi.setSystemTime(new Date('2026-12-26T12:04:00Z'))
  mockGet(url, { ...groceries, title: 'Changed by Kofi' })
  await userEvent.click(screen.getByRole('link', { name: 'Edit' }))
  expect(await title()).toHaveValue('Changed by Kofi')
})

it('keeps people who left on it', async () => {
  mockGet(
    url,
    expenseDetail('Groceries', {
      amount: 200,
      paid: [[yaw, 200]],
      shares: [
        [ama, 100],
        [yaw, 100],
      ],
    }),
  )
  const sent = mockPut(url, errors.formerMember)
  await openApp(`${page}/edit`)
  await title()
  expect(row('Paid by')).toHaveAccessibleName('Paid by Yaw (left)')
  await save()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'it would change the balance of Yaw Darko',
  )
  expect(sent[0]?.body).toMatchObject({ payers: [{ userId: yaw.userId }] })
})

it.each([
  ['the connection drops', 'no connection', 'Save it again to be sure'],
  ['it was deleted', errors.expenseGone, 'This expense has been deleted'],
] as const)('keeps the form when %s', async (_, answer, text) => {
  mockPut(url, answer)
  await openApp(`${page}/edit`)
  await userEvent.type(await title(), '!')
  await save()
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(text)
  expect(alert).not.toHaveTextContent('twice')
  expect(await title()).toHaveValue('Groceries!')
})

it('can’t save a split that no longer adds up', async () => {
  mockGet(
    url,
    expenseDetail('Groceries', {
      amount: 10000,
      splitType: 'EXACT',
      paid: [[ama, 10000]],
      shares: [
        [ama, 5000],
        [kofi, 5000],
      ],
    }),
  )
  const sent = mockPut(url, groceries)
  await openApp(`${page}/edit`)
  await title()
  await userEvent.click(row('Shared by'))
  const kofis = screen.getByRole('textbox', { name: 'Kofi' })
  expect(kofis).toHaveValue('50.00')
  await userEvent.clear(kofis)
  await userEvent.type(kofis, '40')
  expect(kofis).toHaveAccessibleDescription('10.00 left')
  await save()
  expect(sent).toHaveLength(0)
  // Clearing one lets it take the rest.
  await userEvent.clear(screen.getByRole('textbox', { name: 'Esi' }))
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({
    splits: [{ amount: 5000 }, { amount: 4000 }, { amount: 1000 }],
  })
})

it('adds photos to the ones it has', async () => {
  mockGet(url, { ...groceries, photos: [photoBy(kofi, 'one')] })
  mockPut(url, groceries)
  const sent = mockPost(`${url}/photos`, groceries)
  await openApp(`${page}/edit`)
  await title()
  await userEvent.click(row('Photos'))
  const field = screen.getByLabelText('Add photos')
  expect(field).toHaveAccessibleDescription(/It has 1 already/)
  const photo = (name: string) => new File(['x'], name, { type: 'image/png' })
  await userEvent.upload(field, ['1', '2', '3', '4', '5'].map(photo))
  expect(screen.getByRole('alert')).toHaveTextContent(
    'You can add 4 more at most',
  )
  await userEvent.upload(field, photo('new.png'))
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
})

it('offers edit and delete to an admin', async () => {
  mockGet(url, byKofi)
  await openApp(page)
  expect(await screen.findByRole('link', { name: 'Edit' })).toHaveAttribute(
    'href',
    `${page}/edit`,
  )
  expect(screen.getByRole('button', { name: 'Delete' })).toBeVisible()
})

it('offers them to the creator, who need not be an admin', async () => {
  mockGet('/api/v1/groups/{groupId}', notAdmin)
  await openApp(page)
  expect(await screen.findByRole('link', { name: 'Edit' })).toBeVisible()
})

it.each([
  ['another member', byKofi, notAdmin],
  ['a deleted expense', { ...groceries, deleted: true }, group],
  ['an archived group', groceries, { ...group, status: 'ARCHIVED' as const }],
])('offers neither for %s', async (_, expense, inGroup) => {
  mockGet(url, expense)
  mockGet('/api/v1/groups/{groupId}', inGroup)
  await openApp(page)
  await screen.findByRole('heading', { name: 'Groceries' })
  await screen.findAllByText('Flat 4B')
  expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()

  await openApp(`${page}/edit`)
  expect(
    await screen.findByText(/^You can’t change this expense/),
  ).toBeVisible()
})

const confirmDelete = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  const dialog = await screen.findByRole('alertdialog')
  expect(dialog).toHaveTextContent('Delete Groceries?')
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Delete expense' }),
  )
}

it('deletes after a confirmation, and goes back to the group', async () => {
  const sent = mockDelete(url, 'deleted')
  const router = await openApp(page)
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Keep it' }))
  expect(sent).toHaveLength(0)
  await confirmDelete()
  await waitFor(() => expect(router.state.location.pathname).toBe(home))
  expect(sent).toHaveLength(1)

  const restored = mockPost(`${url}/restore`, groceries)
  expect(await screen.findByText('Groceries deleted')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(restored).toHaveLength(1))
})

it('takes an expense that is already gone as deleted', async () => {
  mockDelete(url, 'no connection')
  const router = await openApp(page)
  await confirmDelete()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'We can’t tell whether it was deleted',
  )
  mockDelete(url, errors.expenseGone)
  await confirmDelete()
  await waitFor(() => expect(router.state.location.pathname).toBe(home))
})

it('says why it cannot be deleted', async () => {
  mockDelete(url, errors.formerMember)
  await openApp(page)
  await confirmDelete()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    errors.formerMember.message,
  )
})

it('marks a deleted expense', async () => {
  mockGet(url, { ...groceries, deleted: true })
  await openApp(page)
  expect(await screen.findByText(/^Deleted/)).toBeVisible()
})
