import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import { groceries, group } from '@/test/data'
import { errors } from '@/test/errors'
import { mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/expenses'
const receiptUrl = '/api/v1/groups/{groupId}/expenses/{expenseId}/receipt'

const photo = (name = 'receipt.jpg', type = 'image/jpeg', size = 100) =>
  new File([new Uint8Array(size)], name, { type })

beforeEach(() => mockGroup())

// The browser's own filter of file types can be got around.
const user = userEvent.setup({ applyAccept: false })

const fill = async () => {
  await openApp(`/groups/${group.id}/expenses/new`)
  await user.type(await screen.findByLabelText('What was it for?'), 'Groceries')
  await user.type(screen.getByLabelText('Amount'), '300')
}
const field = () => screen.getByLabelText(/^Receipt/)
const save = () =>
  user.click(screen.getByRole('button', { name: 'Save expense' }))

it('sends the receipt once the expense is saved', async () => {
  mockPost(url, groceries)
  const sent = mockPost(receiptUrl, groceries)
  await fill()
  await user.upload(field(), photo())
  await save()
  await screen.findByRole('heading', { name: 'Groceries' })
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.path).toMatch(/\/expenses\/groceries\/receipt$/)
  expect(sent[0]?.body).toMatchObject({ file: 'image/jpeg' })
  expect(screen.queryByRole('alert')).toBeNull()
})

it('sends none when none was chosen', async () => {
  mockPost(url, groceries)
  const sent = mockPost(receiptUrl, groceries)
  await fill()
  await save()
  await screen.findByRole('heading', { name: 'Groceries' })
  expect(sent).toHaveLength(0)
})

it('keeps the expense when the receipt fails, and tries the photo again', async () => {
  const added = mockPost(url, groceries)
  const lost = mockPost(receiptUrl, 'no connection')
  await fill()
  await user.upload(field(), photo())
  await save()
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('The expense is saved, but the receipt isn’t')
  expect(lost).toHaveLength(1)

  const sent = mockPost(receiptUrl, groceries)
  await user.click(
    within(alert).getByRole('button', { name: 'Add the receipt again' }),
  )
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  expect(sent[0]?.body).toMatchObject({ file: 'image/jpeg' })
  expect(added).toHaveLength(1)
})

it('waits for the API to accept requests again', async () => {
  mockPost(url, groceries)
  mockPost(receiptUrl, errors.rateLimited)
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
])('refuses a file that is %s, and keeps the one before', async (_, wrong) => {
  mockPost(url, groceries)
  const sent = mockPost(receiptUrl, groceries)
  await fill()
  await user.upload(field(), photo())
  await user.upload(field(), wrong)
  expect(field()).toHaveAccessibleDescription(/Use a JPEG, PNG or WebP/)
  expect(screen.getByText('receipt.jpg')).toBeVisible()
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
})

it('can leave the photo out again', async () => {
  mockPost(url, groceries)
  const sent = mockPost(receiptUrl, groceries)
  await fill()
  await user.upload(field(), photo())
  await user.click(screen.getByRole('button', { name: 'Remove receipt.jpg' }))
  expect(field()).toHaveFocus()
  await save()
  await screen.findByRole('heading', { name: 'Groceries' })
  expect(sent).toHaveLength(0)
})

it('offers another photo when the API refused this one', async () => {
  mockPost(url, groceries)
  mockPost(receiptUrl, {
    status: 400,
    code: 'INVALID_FILE',
    message: 'The file is not an image.',
    details: [],
  })
  await fill()
  await user.upload(field(), photo())
  await save()
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('The file is not an image.')
  // Another that is wrong as well, and then a good one.
  const another = within(alert).getByLabelText('Choose another')
  await user.upload(another, photo('receipt.pdf', 'application/pdf'))
  expect(alert).toHaveTextContent('Can’t use receipt.pdf')
  const sent = mockPost(receiptUrl, groceries)
  await user.upload(another, photo('better.png', 'image/png'))
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  expect(sent[0]?.body).toMatchObject({ file: 'image/png' })
})
