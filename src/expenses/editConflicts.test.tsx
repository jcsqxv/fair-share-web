import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { queryClient } from '@/app/queryClient'
import { ama, expenseDetail, groceries, group, kofi, yaw } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError, mockPost, mockPut } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/expenses/{expenseId}'
const page = `/groups/${group.id}/expenses/${groceries.id}`

const theirs = { ...groceries, title: 'Changed by Kofi', version: 2 }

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
const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => userEvent.click(button(name))
const conflict = async () => {
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(
    'Someone changed this while you were editing.',
  )
  return alert
}
/** Whether a reload or closing the tab would get the browser's question. */
const holdsTheTab = () =>
  !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
const choosePhoto = async () => {
  await userEvent.click(screen.getByRole('button', { name: /^Photos / }))
  await userEvent.upload(
    screen.getByLabelText('Add photos'),
    new File(['photo'], 'receipt.jpg', { type: 'image/jpeg' }),
  )
}

/** Types a title, and has it refused as Kofi saved first. */
const collide = async () => {
  const sent = mockPut(url, errors.editConflict)
  const router = await openApp(`${page}/edit`)
  await userEvent.type(await title(), '!')
  mockGet(url, theirs)
  await press('Save changes')
  await conflict()
  return { router, sent }
}

it('sends the version it opened with, also after a newer copy loaded', async () => {
  const sent = mockPut(url, errors.editConflict)
  await openApp(`${page}/edit`)
  await userEvent.type(await title(), '!')

  mockGet(url, theirs)
  await act(() => queryClient.invalidateQueries())
  expect(
    queryClient.getQueryData([
      'groups',
      group.id,
      'expenses',
      'detail',
      'groceries',
    ]),
  ).toMatchObject({ version: 2 })
  await press('Save changes')

  const alert = await conflict()
  expect(alert).toHaveFocus()
  expect(await title()).toHaveValue('Groceries!')
  expect(sent.map(({ body }) => body)).toEqual([
    expect.objectContaining({ title: 'Groceries!', version: 1 }),
  ])
})

it('keeps who was on it when a newer copy has them no longer', async () => {
  const withYaw = expenseDetail('Groceries', {
    amount: 200,
    paid: [[ama, 200]],
    shares: [
      [ama, 100],
      [yaw, 100],
    ],
  })
  mockGet(url, withYaw)
  const sent = mockPut(url, errors.editConflict)
  await openApp(`${page}/edit`)
  await title()
  mockGet(url, theirs)
  await act(() => queryClient.invalidateQueries())
  await press('Save changes')
  await conflict()
  expect(sent[0]?.body).toMatchObject({
    splits: [{ userId: ama.userId }, { userId: yaw.userId }],
  })
})

it('starts again from their version, without a question', async () => {
  const { router, sent: refused } = await collide()
  await press('See their version')
  await waitFor(() =>
    expect(screen.getByLabelText('What for?')).toHaveValue('Changed by Kofi'),
  )
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(refused).toHaveLength(1)
  await waitFor(() =>
    expect(screen.getByRole('heading', { name: 'Edit expense' })).toHaveFocus(),
  )

  // From here on it's their version that counts as unchanged.
  expect(holdsTheTab()).toBe(false)
  await userEvent.type(await title(), '!')
  expect(holdsTheTab()).toBe(true)
  await userEvent.type(await title(), '{Backspace}')
  expect(holdsTheTab()).toBe(false)

  await userEvent.type(await title(), '?')
  const sent = mockPut(url, { ...theirs, version: 3 })
  await press('Save changes')
  await waitFor(() => expect(router.state.location.pathname).toBe(page))
  expect(sent[0]?.body).toMatchObject({ title: 'Changed by Kofi?', version: 2 })
})

it('keeps what was typed when their version doesn’t load', async () => {
  await collide()
  mockGetError(url, errors.unavailable)
  await press('See their version')
  expect(await screen.findByText(/^Something went wrong/)).toBeVisible()
  await conflict()
  expect(await title()).toHaveValue('Groceries!')
  mockGet(url, theirs)
  await press('See their version')
  await waitFor(() =>
    expect(screen.getByLabelText('What for?')).toHaveValue('Changed by Kofi'),
  )
})

it('saves over the newest version, and undoes back to that', async () => {
  const { router } = await collide()
  // Changed once more since the message.
  mockGet(url, { ...theirs, title: 'Kofi again', version: 5 })
  const sent = mockPut(url, { ...groceries, title: 'Groceries!', version: 6 })
  await press('Save mine anyway')
  await waitFor(() => expect(router.state.location.pathname).toBe(page))
  expect(sent[0]?.body).toMatchObject({ title: 'Groceries!', version: 5 })

  await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(sent).toHaveLength(2))
  expect(sent[1]?.body).toMatchObject({ title: 'Kofi again', version: 6 })
})

it('says it again when someone was faster once more', async () => {
  await collide()
  const sent = mockPut(url, errors.editConflict)
  await press('Save mine anyway')
  await waitFor(() => expect(sent).toHaveLength(1))
  await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus())
  await conflict()
  expect(button('See their version')).toBeVisible()
  expect(button('Save mine anyway')).toBeVisible()
  expect(await title()).toHaveValue('Groceries!')

  // The ordinary button never saves over anyone.
  await press('Save changes')
  await waitFor(() => expect(sent).toHaveLength(2))
  expect(sent[1]?.body).toMatchObject({ version: 1 })
})

it.each(['Save mine anyway', 'See their version'])(
  'offers only the way back when it was deleted, after %s',
  async (choice) => {
    const { router } = await collide()
    mockGet(url, { ...theirs, deleted: true, version: 3 })
    mockPut(url, errors.expenseGone)
    await press(choice)
    expect(
      await screen.findByText(/^This expense has been deleted/),
    ).toBeVisible()
    await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus())
    expect(screen.queryByRole('button', { name: /^Save/ })).toBeNull()
    expect(await title()).toHaveValue('Groceries!')

    await userEvent.click(
      within(screen.getByRole('alert')).getByRole('button', {
        name: 'Back to the expense',
      }),
    )
    await waitFor(() => expect(router.state.location.pathname).toBe(page))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(await screen.findByText(/^Deleted/)).toBeVisible()
  },
)

it('leaves a later change alone when the edit is undone', async () => {
  mockPut(url, { ...groceries, title: 'Groceries!', version: 2 })
  await openApp(`${page}/edit`)
  await userEvent.type(await title(), '!')
  await press('Save changes')
  const undo = await screen.findByRole('button', { name: 'Undo' })
  const sent = mockPut(url, errors.editConflict)
  mockGet(url, { ...theirs, version: 3 })
  await userEvent.click(undo)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Someone changed it since, so that can’t be undone.',
  )
  expect(sent.map(({ body }) => body)).toEqual([
    expect.objectContaining({ title: 'Groceries', version: 2 }),
  ])
  expect(
    await screen.findByRole('heading', { name: 'Changed by Kofi' }),
  ).toBeVisible()
})

it('sends the photos once, however often the save is refused', async () => {
  mockPut(url, [errors.editConflict, errors.editConflict, theirs])
  const photos = mockPost(`${url}/photos`, theirs)
  const router = await openApp(`${page}/edit`)
  await title()
  await choosePhoto()
  await press('Save changes')
  await conflict()
  await press('Save mine anyway')
  await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus())
  expect(screen.getByText('receipt.jpg')).toBeVisible()
  expect(photos).toHaveLength(0)
  await press('Save mine anyway')
  await waitFor(() => expect(router.state.location.pathname).toBe(page))
  await waitFor(() => expect(photos).toHaveLength(1))
})

it('keeps the photos when it starts again from their version', async () => {
  mockPut(url, [errors.editConflict, theirs])
  const photos = mockPost(`${url}/photos`, theirs)
  const router = await openApp(`${page}/edit`)
  await title()
  await choosePhoto()
  mockGet(url, theirs)
  await press('Save changes')
  await conflict()
  await press('See their version')
  await waitFor(() =>
    expect(screen.getByLabelText('What for?')).toHaveValue('Changed by Kofi'),
  )
  expect(screen.getByRole('button', { name: /^Photos / })).toHaveAccessibleName(
    'Photos 1 photo',
  )
  expect(holdsTheTab()).toBe(true)
  await press('Save changes')
  await waitFor(() => expect(router.state.location.pathname).toBe(page))
  await waitFor(() => expect(photos).toHaveLength(1))
})

it('says so when it was deleted before anything was saved', async () => {
  mockGet(url, {
    ...groceries,
    createdBy: { id: kofi.userId, displayName: kofi.displayName },
    deleted: true,
  })
  await openApp(`${page}/edit`)
  expect(await screen.findByText(/because it has been deleted/)).toBeVisible()
})
