import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import { ama, esi, groceries, group, kofi } from '@/test/data'
import { errors } from '@/test/errors'
import { mockDelete, mockGet, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/expenses/{expenseId}'
const receiptUrl = `${url}/receipt` as const
const page = `/groups/${group.id}/expenses/groceries`

const link = (signature: string, name = 'one') =>
  `http://files.test/receipts/${name}.jpg?signature=${signature}`
const withReceipt = { ...groceries, receiptUrl: link('1') }

const user = userEvent.setup({ applyAccept: false })
const photo = (type = 'image/jpeg') => new File(['x'], 'a.jpg', { type })

beforeEach(() => mockGroup())

const open = async (expense = groceries, inGroup = group) => {
  mockGet(url, expense)
  mockGet('/api/v1/groups/{groupId}', inGroup)
  await openApp(page)
  await screen.findByRole('heading', { level: 1, name: 'Groceries' })
}
const section = () => within(screen.getByRole('region', { name: 'Receipt' }))
const image = () =>
  section().findByRole('img', { name: 'Receipt for Groceries' })

const kofis = {
  createdBy: { id: kofi.userId, displayName: kofi.displayName },
}
const notAdmin = {
  ...group,
  activeMembers: [{ ...ama, role: 'MEMBER' as const }, kofi, esi],
}

it('adds one, and shows it', async () => {
  await open()
  expect(section().getByText('No receipt')).toBeVisible()
  const sent = mockPost(receiptUrl, withReceipt)
  mockGet(url, withReceipt)
  await user.upload(section().getByLabelText('Add a receipt'), photo())
  expect(await image()).toHaveAttribute('src', link('1'))
  expect(sent[0]?.body).toMatchObject({ file: 'image/jpeg' })
})

it('replaces one', async () => {
  await open(withReceipt)
  const changed = { ...groceries, receiptUrl: link('2', 'two') }
  mockPost(receiptUrl, changed)
  mockGet(url, changed)
  await user.upload(section().getByLabelText('Replace the receipt'), photo())
  await waitFor(async () =>
    expect(await image()).toHaveAttribute('src', link('2', 'two')),
  )
})

it('removes one after a confirmation', async () => {
  await open(withReceipt)
  const sent = mockDelete(receiptUrl, 'deleted')
  const remove = () =>
    user.click(section().getByRole('button', { name: 'Remove the receipt' }))
  await remove()
  await user.click(await screen.findByRole('button', { name: 'Cancel' }))
  expect(sent).toHaveLength(0)

  await remove()
  mockGet(url, groceries)
  await user.click(await screen.findByRole('button', { name: 'Remove photo' }))
  expect(await section().findByText('No receipt')).toBeVisible()
  expect(section().getByLabelText('Add a receipt')).toHaveFocus()
})

it('says so when it could not be removed', async () => {
  await open(withReceipt)
  mockDelete(receiptUrl, 'no connection')
  await user.click(
    section().getByRole('button', { name: 'Remove the receipt' }),
  )
  await user.click(await screen.findByRole('button', { name: 'Remove photo' }))
  const alert = await section().findByRole('alert')
  expect(alert).toHaveTextContent('The photo wasn’t removed.')

  mockDelete(receiptUrl, 'deleted')
  mockGet(url, groceries)
  await user.click(within(alert).getByRole('button', { name: 'Try again' }))
  expect(await section().findByText('No receipt')).toBeVisible()
})

it('sends the same photo again after a lost connection', async () => {
  await open()
  mockPost(receiptUrl, 'no connection')
  await user.upload(section().getByLabelText('Add a receipt'), photo())
  const alert = await section().findByRole('alert')
  expect(alert).toHaveTextContent('That photo didn’t upload.')
  expect(screen.queryByText(/The expense is saved/)).toBeNull()

  const sent = mockPost(receiptUrl, withReceipt)
  mockGet(url, withReceipt)
  await user.click(within(alert).getByRole('button', { name: 'Try again' }))
  expect(await image()).toBeVisible()
  expect(sent).toHaveLength(1)
  expect(section().queryByRole('alert')).toBeNull()
})

it.each([
  ['too big', errors.fileTooLarge, 'That photo is too big'],
  ['of the wrong type', errors.unsupportedFile, 'Only jpg, png and webp'],
])('doesn’t repeat a photo that is %s', async (_, error, text) => {
  await open()
  mockPost(receiptUrl, error)
  await user.upload(section().getByLabelText('Add a receipt'), photo())
  const alert = await section().findByRole('alert')
  expect(alert).toHaveTextContent(text)
  expect(within(alert).queryByRole('button')).toBeNull()
})

it('sends nothing that the API would refuse', async () => {
  await open()
  const sent = mockPost(receiptUrl, withReceipt)
  await user.upload(
    section().getByLabelText('Add a receipt'),
    photo('application/pdf'),
  )
  expect(await section().findByRole('alert')).toHaveTextContent(
    'Can’t use a.jpg',
  )
  expect(sent).toHaveLength(0)
})

it('shows what happened to an expense that was deleted meanwhile', async () => {
  await open()
  mockPost(receiptUrl, errors.expenseGone)
  await user.upload(section().getByLabelText('Add a receipt'), photo())
  mockGet(url, { ...groceries, deleted: true })
  await user.click(
    await section().findByRole('button', { name: 'Show the latest' }),
  )
  expect(await screen.findByRole('heading', { name: 'Deleted' })).toBeVisible()
})

it('gets a new link once for a photo whose link expired', async () => {
  await open(withReceipt)
  mockGet(url, { ...groceries, receiptUrl: link('2') })
  fireEvent.error(await image())
  await waitFor(async () =>
    expect(await image()).toHaveAttribute('src', link('2')),
  )
  fireEvent.error(await image())
  expect(await section().findByRole('alert')).toHaveTextContent(
    'Couldn’t load the photo.',
  )
  await user.click(section().getByRole('button', { name: 'Try again' }))
  expect(await image()).toBeVisible()
})

it('opens it over the page, at full size when asked', async () => {
  await open(withReceipt)
  const open_ = await section().findByRole('button', { name: /open at full/ })
  await user.click(open_)
  const viewer = within(
    await screen.findByRole('dialog', { name: 'Receipt for Groceries' }),
  )
  expect(viewer.getByRole('img')).toHaveAttribute('src', link('1'))
  await user.click(viewer.getByRole('button', { name: 'Full size' }))
  expect(viewer.getByRole('button', { name: 'Fit to screen' })).toBeVisible()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(open_).toHaveFocus()
})

it('lets someone who paid change it, but not the expense', async () => {
  await open({ ...withReceipt, ...kofis }, notAdmin)
  expect(section().getByLabelText('Replace the receipt')).toBeEnabled()
  expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull()
})

it.each([
  [
    'someone else',
    {
      ...groceries,
      ...kofis,
      payers: groceries.payers.map((payer) => ({
        ...payer,
        userId: kofi.userId,
      })),
    },
    notAdmin,
  ],
  [
    'anyone in an archived group',
    groceries,
    { ...group, status: 'ARCHIVED' as const },
  ],
])('offers no change to %s', async (_, expense, inGroup) => {
  await open(expense, inGroup)
  expect(section().getByText(/can add one/)).toBeVisible()
  expect(section().queryByLabelText('Add a receipt')).toBeNull()
})
