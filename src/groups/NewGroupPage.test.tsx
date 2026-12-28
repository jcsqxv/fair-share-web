import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'

import { shapeOf } from '@/account/shapes'
import { queryClient } from '@/app/queryClient'
import { account, currencies, group, groups, pageOf } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'
import { server } from '@/test/server'

const url = '/api/v1/groups'

beforeEach(() => {
  mockGet('/api/v1/currencies/supported', currencies)
  mockGroup()
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
  mockGet(url, pageOf(groups))
})

const nameField = () => screen.findByRole('textbox', { name: 'Group name' })
const create = () =>
  userEvent.click(screen.getByRole('button', { name: 'Create group' }))
const currencyField = () => screen.getByRole('combobox', { name: 'Currency' })

it('creates the group in the default currency and opens it', async () => {
  const sent = mockPost(url, group)
  const router = await openApp('/groups/new')
  await userEvent.type(await nameField(), ' Flat 4B ')
  await waitFor(() => expect(currencyField()).toHaveValue('GHS'))
  await create()

  expect(
    await screen.findByRole('heading', { name: 'Flat 4B' }),
  ).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(`/groups/${group.id}`)
  expect(sent.map(({ body }) => body)).toEqual([
    { name: 'Flat 4B', description: null, currency: 'GHS', endDate: null },
  ])
})

it('shows the new group in a list that was already loaded', async () => {
  mockPost(url, group)
  mockGet(url, pageOf(groups.slice(1)))
  const router = await openApp('/')
  await screen.findByRole('link', { name: /^Lisbon trip/ })
  await userEvent.click(screen.getByRole('link', { name: 'New group' }))
  await userEvent.type(await nameField(), 'Flat 4B')
  mockGet(url, pageOf(groups))
  await create()
  await screen.findByRole('heading', { name: 'Flat 4B' })

  await router.navigate('/')
  expect(
    await screen.findByRole('link', { name: /^Flat 4B/ }),
  ).toBeInTheDocument()
})

it('shows the person’s own shape beside the form', async () => {
  await openApp('/groups/new')
  const preview = (await screen.findByText('Your group')).closest('.block-you')
  await waitFor(() =>
    expect(preview?.querySelector('path')).toHaveAttribute(
      'd',
      shapeOf(account.id).path,
    ),
  )
})

it('keeps a currency chosen before the default arrives', async () => {
  let arrive = () => {}
  const wait = new Promise<void>((resolve) => (arrive = resolve))
  await openApp('/groups/new', () =>
    server.use(
      http.get('http://api.test/api/v1/account', async () => {
        await wait
        return HttpResponse.json(account)
      }),
    ),
  )
  await screen.findByRole('option', { name: 'USD, US Dollar' })
  await userEvent.selectOptions(currencyField(), 'USD')
  arrive()
  await waitFor(() =>
    expect(queryClient.getQueryData(['account'])).toEqual(account),
  )
  expect(currencyField()).toHaveValue('USD')
})

it('points out what is missing or wrong before sending', async () => {
  const sent = mockPost(url, group)
  await openApp('/groups/new')
  await nameField()
  await create()

  expect(await nameField()).toHaveAccessibleDescription('Give the group a name')
  expect(await nameField()).toHaveFocus()
  expect(sent).toEqual([])
})

it('puts the API’s messages on their fields', async () => {
  mockPost(url, {
    status: 400,
    code: 'VALIDATION_ERROR',
    message: 'Validation failed',
    details: [{ field: 'name', message: 'must not contain line breaks' }],
  })
  await openApp('/groups/new')
  await userEvent.type(await nameField(), 'Flat')
  await waitFor(() => expect(currencyField()).toHaveValue('GHS'))
  await create()
  await waitFor(async () =>
    expect(await nameField()).toHaveAccessibleDescription(
      /must not contain line breaks/,
    ),
  )
  expect(await nameField()).toHaveFocus()
  expect(await nameField()).toHaveValue('Flat')
})

it('does not claim to have failed when the connection drops', async () => {
  const sent = mockPost(url, 'no connection')
  await openApp('/groups/new')
  await userEvent.type(await nameField(), 'Flat')
  await waitFor(() => expect(currencyField()).toHaveValue('GHS'))
  await create()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'may or may not have been created',
  )
  expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute(
    'href',
    '/',
  )
  expect(await nameField()).toHaveValue('Flat')
  // Not even one automatic retry.
  expect(sent).toHaveLength(1)
})

it('says why the API refused', async () => {
  mockPost(url, errors.rateLimited)
  await openApp('/groups/new')
  await userEvent.type(await nameField(), 'Flat')
  await waitFor(() => expect(currencyField()).toHaveValue('GHS'))
  await create()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    errors.rateLimited.message,
  )
})

it('sends once for a double click', async () => {
  let sent = 0
  server.use(
    http.post('http://api.test/api/v1/groups', async () => {
      sent += 1
      await delay(50)
      return HttpResponse.json(group)
    }),
  )
  await openApp('/groups/new')
  await userEvent.type(await nameField(), 'Flat')
  await waitFor(() => expect(currencyField()).toHaveValue('GHS'))
  await userEvent.dblClick(screen.getByRole('button', { name: 'Create group' }))
  await screen.findByRole('heading', { name: 'Flat 4B' })
  expect(sent).toBe(1)
})
