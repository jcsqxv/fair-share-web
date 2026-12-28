import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import { ama, esi, groceries, group, kofi, photoBy } from '@/test/data'
import { errors } from '@/test/errors'
import { mockDelete, mockGet, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { leaveTab } from '@/test/leaveTab'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/expenses/{expenseId}'
const photosUrl = `${url}/photos` as const
const photoUrl = `${photosUrl}/{photoId}` as const
const page = `/groups/${group.id}/expenses/groceries`

const own = photoBy(ama, 'own')
const kofis = photoBy(kofi, 'kofis')
const withPhotos = { ...groceries, photos: [own, kofis] }

const user = userEvent.setup({ applyAccept: false })
const file = (name = 'a.jpg', type = 'image/jpeg') =>
  new File(['x'], name, { type })

beforeEach(() => mockGroup())

const open = async (expense = groceries, inGroup = group) => {
  mockGet(url, expense)
  mockGet('/api/v1/groups/{groupId}', inGroup)
  await openApp(page)
  await screen.findByRole('heading', { level: 1, name: 'Groceries' })
}
const section = () => within(screen.getByRole('region', { name: /^Photos/ }))
const picker = () => section().getByLabelText('Add photos')
const row = (name: RegExp) => section().getByRole('button', { name })
const view = async (name: RegExp) => {
  await user.click(row(name))
  return within(await screen.findByRole('dialog'))
}

const byKofi = {
  createdBy: { id: kofi.userId, displayName: kofi.displayName },
}
const notAdmin = {
  ...group,
  activeMembers: [{ ...ama, role: 'MEMBER' as const }, kofi, esi],
}
const paidByKofi = {
  ...withPhotos,
  ...byKofi,
  payers: groceries.payers.map((payer) => ({ ...payer, userId: kofi.userId })),
}

it('adds several, and shows who added each', async () => {
  await open()
  expect(section().getByText(/A photo of the receipt/)).toBeVisible()
  const sent = mockPost(photosUrl, withPhotos)
  mockGet(url, withPhotos)
  await user.upload(picker(), [file('a.jpg'), file('b.jpg')])
  expect(await section().findByText('Added by you')).toBeVisible()
  expect(section().getByText('Added by Kofi')).toBeVisible()
  expect(section().getByText('2 of 5')).toBeVisible()
  await waitFor(() => expect(sent).toHaveLength(2))
  expect(sent[0]?.body).toMatchObject({ file: 'image/jpeg' })
  expect(sent[0]?.key).not.toBe(sent[1]?.key)
})

it('leaves out the files it can’t use, and sends the rest', async () => {
  await open()
  const sent = mockPost(photosUrl, withPhotos)
  await user.upload(picker(), [file(), file('b.pdf', 'application/pdf')])
  expect(await section().findByRole('alert')).toHaveTextContent(
    'Can’t use b.pdf',
  )
  await waitFor(() => expect(sent).toHaveLength(1))
})

it('says how many can still be added before it sends any', async () => {
  await open(withPhotos)
  const sent = mockPost(photosUrl, withPhotos)
  await user.upload(
    picker(),
    ['1', '2', '3', '4'].map((name) => file(name)),
  )
  expect(await section().findByRole('alert')).toHaveTextContent(
    'You can add 3 more at most, as 5 is the most an expense can have.',
  )
  expect(sent).toHaveLength(0)
})

it('takes no more than five', async () => {
  await open({
    ...groceries,
    photos: ['1', '2', '3', '4', '5'].map((id) => photoBy(ama, id)),
  })
  expect(section().getByText('5 of 5')).toBeVisible()
  expect(section().queryByLabelText('Add photos')).toBeNull()
})

it('loads the expense again when others added photos meanwhile', async () => {
  await open()
  mockPost(photosUrl, errors.photoLimit)
  mockGet(url, withPhotos)
  await user.upload(picker(), file())
  const alert = await section().findByRole('alert')
  expect(alert).toHaveTextContent('Others added photos meanwhile')
  expect(within(alert).queryByRole('button', { name: /again/ })).toBeNull()
  expect(await section().findByText('Added by Kofi')).toBeVisible()
})

it('shows what happened to an expense that was deleted meanwhile', async () => {
  await open()
  mockPost(photosUrl, errors.expenseGone)
  mockGet(url, { ...withPhotos, deleted: true })
  await user.upload(picker(), file())
  expect(await screen.findByText(/^Deleted/)).toBeVisible()
  expect(section().queryByLabelText('Add photos')).toBeNull()
})

it('sends the ones that failed again, with the same key', async () => {
  await open()
  const lost = mockPost(photosUrl, 'no connection')
  await user.upload(picker(), file())
  const alert = await section().findByRole('alert')
  expect(alert).toHaveTextContent('1 photo wasn’t added')
  expect(alert).not.toHaveTextContent('The expense is saved')

  const sent = mockPost(photosUrl, withPhotos)
  mockGet(url, withPhotos)
  await user.click(
    within(alert).getByRole('button', { name: 'Send 1 photo again' }),
  )
  expect(await section().findByText('Added by Kofi')).toBeVisible()
  expect(section().queryByRole('alert')).toBeNull()
  expect(sent.map(({ key }) => key)).toEqual(lost.map(({ key }) => key))
})

it.each([
  ['too big', errors.fileTooLarge, 'a.jpg is too big'],
  ['of the wrong type', errors.unsupportedFile, 'Can’t use a.jpg'],
])('says which photo is %s', async (_, error, text) => {
  await open()
  mockPost(photosUrl, error)
  await user.upload(picker(), file())
  const alert = await section().findByRole('alert')
  expect(alert).toHaveTextContent(text)
  expect(within(alert).queryByRole('button', { name: /again/ })).toBeNull()
})

it('says which photo can’t be made small enough, without sending it', async () => {
  await open()
  const sent = mockPost(photosUrl, withPhotos)
  const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.jpg', {
    type: 'image/jpeg',
  })
  await user.upload(picker(), big)
  const alert = await section().findByRole('alert')
  expect(alert).toHaveTextContent('Can’t open huge.jpg to make it smaller.')
  expect(within(alert).queryByRole('button', { name: /again/ })).toBeNull()
  expect(sent).toHaveLength(0)
})

it('opens one over the page, and goes to the others', async () => {
  await open(withPhotos)
  const viewer = await view(/^Added by you/)
  expect(
    viewer.getByRole('img', { name: 'Photo added by you' }),
  ).toHaveAttribute('src', own.url)
  expect(viewer.getByText('1 of 2')).toBeVisible()
  await user.click(viewer.getByRole('button', { name: 'Next photo' }))
  expect(viewer.getByRole('img', { name: 'Photo added by Kofi' })).toBeVisible()
  expect(viewer.getByRole('button', { name: 'Next photo' })).toHaveFocus()
  await user.keyboard('{ArrowLeft}')
  expect(viewer.getByText('1 of 2')).toBeVisible()
  await user.keyboard('{ArrowRight}{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() => expect(row(/^Added by Kofi/)).toHaveFocus())
})

it('removes one after a confirmation', async () => {
  await open(withPhotos)
  const sent = mockDelete(photoUrl, 'deleted')
  const viewer = await view(/^Added by you/)
  await user.click(viewer.getByRole('button', { name: 'Remove' }))
  await user.click(await screen.findByRole('button', { name: 'Keep it' }))
  expect(sent).toHaveLength(0)

  await user.click(viewer.getByRole('button', { name: 'Remove' }))
  mockGet(url, { ...groceries, photos: [kofis] })
  await user.click(await screen.findByRole('button', { name: 'Remove photo' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(section().queryByText('Added by you')).toBeNull()
  const message = await screen.findByText('Photo removed')
  await waitFor(() => expect(message.closest('[role=status]')).toHaveFocus())
  // Only once it can't be taken back any more.
  expect(sent).toHaveLength(0)
  leaveTab()
  await waitFor(() => expect(sent[0]?.path).toMatch(/\/photos\/own$/))
  expect(section().queryByText('Added by you')).toBeNull()
})

it('puts one back that was just removed', async () => {
  await open(withPhotos)
  const sent = mockDelete(photoUrl, 'deleted')
  const viewer = await view(/^Added by you/)
  await user.click(viewer.getByRole('button', { name: 'Remove' }))
  await user.click(await screen.findByRole('button', { name: 'Remove photo' }))
  await user.click(await screen.findByRole('button', { name: 'Undo' }))
  expect(section().getByText('Added by you')).toBeVisible()
  leaveTab()
  expect(sent).toHaveLength(0)
})

it('takes one that is already gone as removed', async () => {
  await open(withPhotos)
  mockDelete(photoUrl, errors.photoGone)
  const viewer = await view(/^Added by you/)
  await user.click(viewer.getByRole('button', { name: 'Remove' }))
  mockGet(url, { ...groceries, photos: [kofis] })
  await user.click(await screen.findByRole('button', { name: 'Remove photo' }))
  await screen.findByText('Photo removed')
  leaveTab()
  await waitFor(() => expect(screen.queryByText('Photo removed')).toBeNull())
  expect(screen.queryByRole('alert')).toBeNull()
  expect(section().queryByText('Added by you')).toBeNull()
})

it('says so when one could not be removed', async () => {
  await open(withPhotos)
  mockDelete(photoUrl, 'no connection')
  const viewer = await view(/^Added by you/)
  await user.click(viewer.getByRole('button', { name: 'Remove' }))
  await user.click(await screen.findByRole('button', { name: 'Remove photo' }))
  await screen.findByText('Photo removed')
  leaveTab()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'The photo wasn’t removed.',
  )
  expect(section().getByText('Added by you')).toBeVisible()
})

it('gets a new link once for a photo whose link expired', async () => {
  await open(withPhotos)
  const viewer = await view(/^Added by you/)
  const image = () => viewer.findByRole('img', { name: 'Photo added by you' })
  const fresh = photoBy(ama, 'own', '2')
  mockGet(url, { ...groceries, photos: [fresh, kofis] })
  fireEvent.error(await image())
  await waitFor(async () =>
    expect(await image()).toHaveAttribute('src', fresh.url),
  )
  fireEvent.error(await image())
  expect(await viewer.findByRole('alert')).toHaveTextContent(
    'Couldn’t load the photo.',
  )
  await user.click(viewer.getByRole('button', { name: 'Try again' }))
  expect(await image()).toBeVisible()
})

it('lets someone who paid add photos and remove their own only', async () => {
  await open({ ...withPhotos, ...byKofi }, notAdmin)
  expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull()
  expect(picker()).toBeEnabled()
  const viewer = await view(/^Added by you/)
  expect(viewer.getByRole('button', { name: 'Remove' })).toBeVisible()
  await user.click(viewer.getByRole('button', { name: 'Next photo' }))
  expect(viewer.queryByRole('button', { name: 'Remove' })).toBeNull()
})

it.each([
  ['someone else', paidByKofi, notAdmin, /^Added by Kofi/],
  [
    'anyone in an archived group',
    withPhotos,
    { ...group, status: 'ARCHIVED' as const },
    /^Added by you/,
  ],
  [
    'anyone once it is deleted',
    { ...withPhotos, deleted: true },
    group,
    /^Added by you/,
  ],
])('only shows them to %s', async (_, expense, inGroup, name) => {
  await open(expense, inGroup)
  expect(section().queryByLabelText('Add photos')).toBeNull()
  const viewer = await view(name)
  expect(viewer.getByRole('img')).toBeVisible()
  expect(viewer.queryByRole('button', { name: 'Remove' })).toBeNull()
})

it('says nothing about photos when there are none to see or add', async () => {
  await open({ ...paidByKofi, photos: [] }, notAdmin)
  expect(screen.queryByRole('region', { name: /^Photos/ })).toBeNull()
})
