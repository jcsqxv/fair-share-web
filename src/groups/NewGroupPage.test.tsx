import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { shapeOf } from '@/account/shapes'
import { queryClient } from '@/app/queryClient'
import { account, currencies, group, groups, pageOf } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockPatch, mockPost } from '@/test/mockApi'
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

it('keeps what was typed when someone has too many groups', async () => {
  mockPost(url, errors.groupLimit)
  await openApp('/groups/new')
  await userEvent.type(await nameField(), 'Flat 4B')
  await waitFor(() => expect(currencyField()).toHaveValue('GHS'))
  await create()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    errors.groupLimit.message,
  )
  expect(await nameField()).toHaveValue('Flat 4B')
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

describe('the first group of a new account', () => {
  const fresh = { ...account, defaultCurrency: 'USD' }
  const help = /This becomes your own currency too/

  beforeEach(() => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-GH'])
    const options = Intl.DateTimeFormat().resolvedOptions()
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      ...options,
      timeZone: 'Africa/Accra',
    })
    mockGet('/api/v1/account', fresh)
    mockGet(url, pageOf([]))
  })
  afterEach(() => void vi.restoreAllMocks())

  async function open() {
    const router = await openApp('/groups/new', () => {
      mockGet('/api/v1/account', fresh)
    })
    await screen.findByRole('option', { name: 'GHS, Ghanaian Cedi' })
    return router
  }

  async function createAs(currency: string) {
    mockPost(url, { ...group, currency })
    await userEvent.type(await nameField(), 'Flat 4B')
    await create()
    await screen.findByRole('heading', { name: 'Flat 4B' })
  }

  it('starts in the currency of the region, which becomes theirs', async () => {
    const saved = mockPatch('/api/v1/account', account)
    await open()
    await waitFor(() => expect(currencyField()).toHaveValue('GHS'))
    expect(screen.getByText(help)).toBeInTheDocument()
    await createAs('GHS')
    await waitFor(() =>
      expect(saved.map(({ body }) => body)).toEqual([
        { defaultCurrency: 'GHS' },
      ]),
    )
  })

  it('lets them leave the untouched form', async () => {
    const router = await open()
    await waitFor(() => expect(currencyField()).toHaveValue('GHS'))
    await router.navigate('/')
    expect(router.state.location.pathname).toBe('/')
  })

  it('keeps the account’s currency where the API lacks the region’s', async () => {
    mockGet('/api/v1/currencies/supported', [
      { code: 'USD', decimals: 2, name: 'US Dollar', endDate: '2026-12-25' },
    ])
    await openApp('/groups/new', () => mockGet('/api/v1/account', fresh))
    await screen.findByRole('option', { name: 'USD, US Dollar' })
    await waitFor(() => expect(currencyField()).toHaveValue('USD'))
  })

  it('is only the first', async () => {
    mockGet(url, pageOf(groups))
    await open()
    await waitFor(() => expect(currencyField()).toHaveValue('USD'))
    expect(screen.queryByText(help)).not.toBeInTheDocument()
  })

  it('never changes a currency the person set', async () => {
    await openApp('/groups/new', () =>
      mockGet('/api/v1/account', { ...account, defaultCurrency: 'EUR' }),
    )
    await screen.findByRole('option', { name: 'EUR, Euro' })
    await waitFor(() => expect(currencyField()).toHaveValue('EUR'))
    expect(screen.queryByText(help)).not.toBeInTheDocument()
  })

  it('leaves a currency that was changed meanwhile', async () => {
    const saved = mockPatch('/api/v1/account', account)
    await open()
    await waitFor(() => expect(currencyField()).toHaveValue('GHS'))
    mockGet('/api/v1/account', { ...account, defaultCurrency: 'EUR' })
    await createAs('GHS')
    await waitFor(() =>
      expect(queryClient.getQueryData(['account'])).toHaveProperty(
        'defaultCurrency',
        'EUR',
      ),
    )
    expect(saved).toEqual([])
  })

  it('says nothing when their currency cannot be saved', async () => {
    const saved = mockPatch('/api/v1/account', 'no connection')
    await open()
    await waitFor(() => expect(currencyField()).toHaveValue('GHS'))
    await createAs('GHS')
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

it('shows the reference of the latest failure under the form', async () => {
  mockPost(url, [
    errors.serverError,
    { ...errors.serverError, reference: 'B4TN-6WQE' },
  ])
  await openApp('/groups/new')
  await userEvent.type(await nameField(), 'Flat 4B')
  await waitFor(() => expect(currencyField()).toHaveValue('GHS'))
  await create()
  expect(await screen.findByText('7KQ2-MX9D')).toBeInTheDocument()

  await create()
  expect(await screen.findByText('B4TN-6WQE')).toBeInTheDocument()
  expect(screen.queryByText('7KQ2-MX9D')).not.toBeInTheDocument()
})

describe('the limit on groups', () => {
  // Two of them aren't archived.
  const active = groups.filter(({ status }) => status !== 'ARCHIVED').length
  const limited = (groupLimit: number, path = '/groups/new') =>
    openApp(path, () => mockGet('/api/v1/account', { ...account, groupLimit }))

  it('is said before making one', async () => {
    await limited(50)
    expect(
      await screen.findByText(/You can be in up to 50 groups/),
    ).toBeInTheDocument()
  })

  it('says how many the person is in when near', async () => {
    await limited(active + 1)
    expect(
      await screen.findByText(`You’re in ${active} of ${active + 1} groups.`),
    ).toBeInTheDocument()
  })

  it.each([0, 1])('takes the place of the form, %i above', async (above) => {
    await limited(active - above)
    expect(
      await screen.findByRole('heading', {
        name: new RegExp(`^You’re in ${active} group.*that’s the most$`),
      }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(
      screen.getByRole('link', { name: 'See your groups' }),
    ).toHaveAttribute('href', '/')
  })

  it('shows on Home only when near or full', async () => {
    await limited(active, '/')
    expect(
      await screen.findByText(`You’re in ${active} of ${active} groups`),
    ).toBeInTheDocument()
  })
})
