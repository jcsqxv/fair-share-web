import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import { groceries, group } from '@/test/data'
import { errors } from '@/test/errors'
import { mockDelete, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/expenses'
const photosUrl = '/api/v1/groups/{groupId}/expenses/{expenseId}/photos'

const photo = (name = 'receipt.jpg', type = 'image/jpeg', size = 100) =>
  new File([new Uint8Array(size)], name, { type })

beforeEach(() => mockGroup())

// The browser's own filter of file types can be got around.
const user = userEvent.setup({ applyAccept: false })

const named = (name: string) => photo(name)

const fill = async () => {
  const router = await openApp(`/groups/${group.id}/expenses/new`)
  await user.type(await screen.findByLabelText('What for?'), 'Groceries')
  await user.type(screen.getByLabelText('How much?'), '300')
  await user.click(screen.getByRole('button', { name: /^Photos/ }))
  return router
}
const field = () => screen.getByLabelText('Add photos')
const save = () =>
  user.click(screen.getByRole('button', { name: 'Save expense' }))

it('sends the photos once the expense is saved, one request each', async () => {
  mockPost(url, groceries)
  const sent = mockPost(photosUrl, groceries)
  await fill()
  await user.upload(field(), [photo('one.jpg'), photo('two.jpg')])
  await save()
  await screen.findByText('Groceries added')
  await waitFor(() => expect(sent).toHaveLength(2))
  expect(sent[0]?.path).toMatch(/\/expenses\/groceries\/photos$/)
  expect(sent[0]?.key).toBeTruthy()
  expect(sent[0]?.key).not.toBe(sent[1]?.key)
  expect(sent[0]?.body).toMatchObject({ file: 'image/jpeg' })
  expect(screen.queryByRole('alert')).toBeNull()
})

it('sends none when none was chosen', async () => {
  mockPost(url, groceries)
  const sent = mockPost(photosUrl, groceries)
  await fill()
  await save()
  await screen.findByText('Groceries added')
  expect(sent).toHaveLength(0)
})

it('sends only the photo again that failed, with the same key', async () => {
  const added = mockPost(url, groceries)
  const first = mockPost(photosUrl, [groceries, 'no connection', groceries])
  await fill()
  await user.upload(field(), ['one.jpg', 'two.jpg', 'three.jpg'].map(named))
  await save()
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('The expense is saved, but 1 photo isn’t')
  expect(alert).toHaveTextContent('two.jpg didn’t upload.')
  expect(first).toHaveLength(3)

  const sent = mockPost(photosUrl, groceries)
  await user.click(
    within(alert).getByRole('button', { name: 'Send 1 photo again' }),
  )
  await waitFor(() => expect(sent).toHaveLength(1))
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  expect(sent[0]?.key).toBe(first[1]?.key)
  expect(added).toHaveLength(1)
})

it('forgets the photos of an expense that is taken back', async () => {
  mockPost(url, groceries)
  mockPost(photosUrl, 'no connection')
  mockDelete(`${url}/{expenseId}`, 'deleted')
  await fill()
  await user.upload(field(), photo())
  await save()
  await screen.findByRole('alert')
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
})

it('carries on when the person leaves the group', async () => {
  mockPost(url, groceries)
  const sent = mockPost(photosUrl, groceries)
  const router = await fill()
  await user.upload(field(), ['one.jpg', 'two.jpg', 'three.jpg'].map(named))
  await save()
  await screen.findByText('Groceries added')
  await act(() => router.navigate('/'))
  await waitFor(() => expect(sent).toHaveLength(3))
})

it('waits for the API to accept requests again', async () => {
  mockPost(url, groceries)
  mockPost(photosUrl, errors.rateLimited)
  await fill()
  await user.upload(field(), photo())
  await save()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    errors.rateLimited.message,
  )
})

it.each([
  ['of another type', photo('receipt.pdf', 'application/pdf')],
  ['too big', photo('huge.jpg', 'image/jpeg', 5 * 1024 * 1024 + 1)],
  ['empty', photo('empty.jpg', 'image/jpeg', 0)],
])('refuses a file that is %s, and keeps the others', async (_, wrong) => {
  mockPost(url, groceries)
  const sent = mockPost(photosUrl, groceries)
  await fill()
  await user.upload(field(), photo())
  await user.upload(field(), wrong)
  // A big one is refused only once it can't be made smaller.
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Use a JPEG, PNG or WebP',
  )
  expect(screen.getByText('receipt.jpg')).toBeVisible()
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
})

it('says which photo it is making smaller, and drops one it can’t', async () => {
  await fill()
  const big = photo('huge.jpg', 'image/jpeg', 5 * 1024 * 1024 + 1)
  fireEvent.change(field(), { target: { files: [photo(), big] } })
  expect(
    screen.getByText('Making it smaller…').parentElement,
  ).toHaveTextContent('huge.jpg')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Can’t open huge.jpg to make it smaller.',
  )
  expect(screen.queryByText('Making it smaller…')).toBeNull()
  expect(screen.queryByText('huge.jpg')).toBeNull()
  expect(screen.getByText('receipt.jpg')).toBeVisible()
})

it('can leave the photo out again', async () => {
  mockPost(url, groceries)
  const sent = mockPost(photosUrl, groceries)
  await fill()
  await user.upload(field(), photo())
  await user.click(screen.getByRole('button', { name: 'Remove receipt.jpg' }))
  expect(field()).toHaveFocus()
  await save()
  await screen.findByText('Groceries added')
  expect(sent).toHaveLength(0)
})

it('doesn’t offer to repeat a photo that the API refused', async () => {
  mockPost(url, groceries)
  mockPost(photosUrl, {
    status: 400,
    code: 'INVALID_FILE',
    message: 'The file is not an image.',
    details: [],
  })
  await fill()
  await user.upload(field(), photo())
  await save()
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(
    'Can’t use receipt.jpg. The file is not an image.',
  )
  expect(within(alert).queryByRole('button', { name: /again/ })).toBeNull()
  await user.click(within(alert).getByRole('button', { name: 'Dismiss' }))
  expect(screen.queryByRole('alert')).toBeNull()
})
