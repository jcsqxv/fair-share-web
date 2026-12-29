import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import {
  ama,
  balancesOf,
  debt,
  esi,
  group,
  kofi,
  kofisMomo,
  pageOf,
  payment,
  pays,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/settlements'
const home = `/groups/${group.id}`
const form = `${home}/settle?to=${kofi.userId}`

const toKofi = payment(ama, kofi)

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date('2026-12-26T12:00:00Z'),
    toFake: ['Date'],
  })
  mockGroup()
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf([debt(ama, kofi, 6240)]),
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const amount = () => screen.findByLabelText('You paid Kofi')
const reference = () => screen.getByLabelText('Reference, like a MoMo ID')
const record = () => screen.getByRole('button', { name: 'Record payment' })
const photo = (type = 'image/png', name = 'transfer.png') =>
  new File(['photo'], name, { type })

it('records a payment of all that is owed, with a reference', async () => {
  const sent = mockPost(url, toKofi)
  const router = await openApp(form)
  expect(await amount()).toHaveValue('62.40')
  expect(await amount()).toHaveAccessibleDescription('You owe Kofi 62.40')
  expect(screen.getByRole('banner')).toHaveTextContent('Pay Kofi')
  expect(
    screen.getByRole('region', { name: 'What happens next' }),
  ).toHaveTextContent('Your balance changes when Kofi says yes.')

  await userEvent.type(reference(), ' MP2612.1041 ')
  await userEvent.click(record())
  await waitFor(() =>
    expect(router.state.location.pathname).toBe(
      `${home}/settlements/${toKofi.id}`,
    ),
  )
  expect(await screen.findByText('Sent to Kofi')).toBeInTheDocument()
  expect(sent).toEqual([
    {
      path: `/api/v1${home}/settlements`,
      key: expect.stringMatching(/^[\da-f-]{36}$/) as string,
      body: {
        recipientId: kofi.userId,
        amount: 6240,
        settledAt: '2026-12-26',
        note: null,
        proofReference: 'MP2612.1041',
      },
    },
  ])
})

it('shows the payment in the group right away', async () => {
  const router = await openApp(home)
  expect(
    await screen.findByRole('link', { name: /^You owe Pay/ }),
  ).toBeVisible()
  mockPost(url, toKofi)
  await act(() => router.navigate(form))
  await amount()
  await userEvent.type(reference(), 'MP2612')
  mockGet(url, pageOf([toKofi]))
  await userEvent.click(record())
  await screen.findByText('Sent to Kofi')
  await act(() => router.navigate(home))
  expect(
    await screen.findByRole('link', {
      name: /^Waiting for Kofi to check your payment/,
    }),
  ).toBeVisible()
})

it('sends a photo as a part beside the payment', async () => {
  const sent = mockPost(url, toKofi)
  await openApp(form)
  await amount()
  await userEvent.upload(screen.getByLabelText('Add a photo'), photo())
  expect(screen.getByText('transfer.png')).toBeVisible()
  await userEvent.click(record())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toEqual({
    settlement: 'application/json',
    proof: 'image/png',
  })
})

it('sends nothing without proof, or with two', async () => {
  const sent = mockPost(url, toKofi)
  await openApp(form)
  await amount()
  await userEvent.click(record())
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Add a reference or a photo',
  )
  expect(reference()).toHaveFocus()
  expect(reference()).toBeInvalid()

  await userEvent.type(reference(), 'MP1')
  expect(reference()).toBeValid()
  await userEvent.upload(screen.getByLabelText('Add a photo'), photo())
  await userEvent.click(record())
  expect(screen.getByRole('alert')).toHaveTextContent('not both')
  expect(sent).toHaveLength(0)

  await userEvent.click(
    screen.getByRole('button', { name: 'Remove transfer.png' }),
  )
  await userEvent.click(record())
  await waitFor(() => expect(sent).toHaveLength(1))
})

it('refuses a file that is not a photo', async () => {
  await openApp(form)
  await amount()
  await userEvent.upload(
    screen.getByLabelText('Add a photo'),
    photo('application/pdf', 'transfer.pdf'),
    { applyAccept: false },
  )
  expect(screen.getByRole('alert')).toHaveTextContent('Can’t use transfer.pdf')
})

it('refuses a photo that can’t be made small enough', async () => {
  await openApp(form)
  await amount()
  const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.png', {
    type: 'image/png',
  })
  await userEvent.upload(screen.getByLabelText('Add a photo'), big)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Can’t open huge.png to make it smaller.',
  )
  expect(screen.getByLabelText('Add a photo')).toBeInTheDocument()
})

it('has the date and the note in rows that open', async () => {
  const sent = mockPost(url, toKofi)
  await openApp(form)
  await amount()
  await userEvent.type(reference(), 'MP1')
  const date = screen.getByRole('button', { name: 'Paid on Today' })
  expect(date).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(date)
  expect(date).toHaveAttribute('aria-expanded', 'true')
  await userEvent.clear(screen.getByLabelText('Date'))
  await userEvent.type(screen.getByLabelText('Date'), '2026-12-20')
  await userEvent.click(screen.getByRole('button', { name: 'Note None' }))
  await userEvent.type(
    screen.getByLabelText('Anything Kofi should know (optional)'),
    'From my other number',
  )
  await userEvent.click(record())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({
    settledAt: '2026-12-20',
    note: 'From my other number',
  })
})

it('opens the row of a date that has not come yet', async () => {
  const sent = mockPost(url, toKofi)
  await openApp(form)
  await amount()
  await userEvent.type(reference(), 'MP1')
  const row = screen.getByRole('button', { name: /^Paid on/ })
  await userEvent.click(row)
  await userEvent.clear(screen.getByLabelText('Date'))
  await userEvent.type(screen.getByLabelText('Date'), '2026-12-27')
  await userEvent.click(row)
  await userEvent.click(record())
  expect(row).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByLabelText('Date')).toHaveAccessibleDescription(
    'Choose today or an earlier day',
  )
  expect(sent).toHaveLength(0)
})

it('offers what is owed in place of more', async () => {
  const sent = mockPost(url, toKofi)
  await openApp(form)
  await userEvent.clear(await amount())
  await userEvent.type(await amount(), '70')
  await userEvent.type(reference(), 'MP1')
  await userEvent.click(record())
  expect(await amount()).toHaveAccessibleDescription(
    'That’s more than you owe Kofi, 62.40',
  )
  expect(await amount()).toHaveFocus()
  expect(sent).toHaveLength(0)
  await userEvent.click(screen.getByRole('button', { name: 'Use 62.40' }))
  expect(await amount()).toHaveValue('62.40')
  expect(await amount()).toBeValid()
})

it('offers the most the API takes when the balances have changed', async () => {
  mockPost(url, errors.exceedsBalance)
  await openApp(form)
  await amount()
  await userEvent.type(reference(), 'MP1')
  await userEvent.click(record())
  await userEvent.click(
    await screen.findByRole('button', { name: 'Use 50.00' }),
  )
  const sent = mockPost(url, toKofi)
  await userEvent.click(record())
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({ amount: 5000 })
})

it('sends the same key again after no answer', async () => {
  const lost = mockPost(url, 'no connection')
  await openApp(form)
  await amount()
  await userEvent.type(reference(), 'MP1')
  await userEvent.click(record())
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('won’t record it twice')
  expect(reference()).toHaveValue('MP1')
  const sent = mockPost(url, toKofi)
  await userEvent.click(
    within(alert).getByRole('button', { name: 'Try again' }),
  )
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent).toEqual(lost)
})

it('sends once for a double click', async () => {
  const sent = mockPost(url, toKofi)
  const router = await openApp(form)
  await amount()
  await userEvent.type(reference(), 'MP1')
  await userEvent.dblClick(record())
  await waitFor(() =>
    expect(router.state.location.pathname).toContain('/settlements/'),
  )
  expect(sent).toHaveLength(1)
})

it.each([
  ['a photo is too big', errors.fileTooLarge, 'That photo is too big'],
  [
    'a photo is of another type',
    errors.unsupportedFile,
    'Can’t use that photo',
  ],
  ['the group was archived', errors.archived, 'This group has been archived'],
  ['there are too many requests', errors.rateLimited, 'Try again in 12'],
  ['an earlier try was recorded', errors.keyReused, 'An earlier version'],
])('keeps the form when %s', async (_, error, text) => {
  mockPost(url, error)
  await openApp(form)
  await amount()
  await userEvent.upload(screen.getByLabelText('Add a photo'), photo())
  await userEvent.click(record())
  expect(await screen.findByRole('alert')).toHaveTextContent(text)
  expect(screen.getByText('transfer.png')).toBeVisible()
  expect(record()).toBeEnabled()
})

it('leads to the payment still waiting when there is one already', async () => {
  mockPost(url, errors.pendingSettlement)
  await openApp(form)
  await amount()
  await userEvent.type(reference(), 'MP1')
  mockGet(url, pageOf([toKofi]))
  await userEvent.click(record())
  expect(
    await screen.findByRole('link', { name: 'See the payment' }),
  ).toHaveAttribute('href', `${home}/settlements/${toKofi.id}`)
  expect(screen.getByRole('alert')).toHaveTextContent(
    'to Kofi is waiting for them to confirm it',
  )
})

it('has no form while a payment to them waits', async () => {
  mockGet(url, pageOf([toKofi]))
  await openApp(form)
  expect(
    await screen.findByRole('link', { name: 'See the payment' }),
  ).toBeVisible()
  expect(screen.queryByLabelText('You paid Kofi')).not.toBeInTheDocument()
})

it('leads to a payment that didn’t arrive instead of recording another', async () => {
  mockGet(url, pageOf([payment(ama, kofi, { status: 'DISPUTED' })]))
  await openApp(form)
  expect(
    await screen.findByText(/^Kofi says your payment of GHS\s50\.00 didn’t/),
  ).toBeVisible()
  expect(screen.getByRole('link', { name: 'See the payment' })).toHaveAttribute(
    'href',
    `${home}/settlements/${toKofi.id}`,
  )
  expect(screen.queryByLabelText('You paid Kofi')).not.toBeInTheDocument()
})

it('has the form when a payment that didn’t arrive is closed', async () => {
  mockGet(
    url,
    pageOf([payment(ama, kofi, { status: 'DISPUTED', open: false })]),
  )
  await openApp(form)
  expect(await amount()).toHaveValue('62.40')
  expect(screen.getByRole('main')).not.toHaveTextContent(/arrive[^d]/)
})

it('asks who was paid when it isn’t known', async () => {
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf(
      [debt(ama, kofi, 3000), debt(ama, esi, 5000)],
      [pays(ama, esi, 5000), pays(ama, kofi, 3000)],
    ),
  )
  await openApp(`${home}/settle`)
  expect(
    await screen.findByRole('heading', { name: 'Who did you pay?' }),
  ).toBeVisible()
  const people = within(screen.getByRole('main')).getAllByRole('link')
  expect(people.map((one) => one.textContent)).toEqual([
    expect.stringMatching(/^Esi You owe GHS\s50\.00$/),
    expect.stringMatching(/^Kofi You owe GHS\s30\.00$/),
  ])
  await userEvent.click(people[1] as HTMLElement)
  expect(await amount()).toHaveValue('30.00')
})

it('says so when nothing is owed to them', async () => {
  mockGet('/api/v1/groups/{groupId}/balances', balancesOf([]))
  await openApp(form)
  expect(
    await screen.findByText('You have nothing to pay Kofi right now.'),
  ).toBeVisible()
})

// As when somebody else opens a link that asks one person to pay.
it.each([
  ['somebody who owes nothing', kofi.userId, 'You have nothing to pay Kofi'],
  ['the one who sent it', ama.userId, 'There’s nobody to pay in this group'],
])('has no form for %s', async (_, to, text) => {
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf([debt(esi, kofi, 5000)]),
  )
  await openApp(`${home}/settle?to=${to}`)
  expect(await screen.findByText(`${text} right now.`)).toBeVisible()
  expect(screen.getByRole('link', { name: 'Back to Balances' })).toBeVisible()
  expect(screen.queryByRole('textbox')).toBeNull()
})

it('has no form in an archived group', async () => {
  mockGet('/api/v1/groups/{groupId}', { ...group, status: 'ARCHIVED' })
  await openApp(form)
  expect(await screen.findByText(/This group is archived/)).toBeVisible()
  expect(screen.queryByLabelText('You paid Kofi')).not.toBeInTheDocument()
})

const detailsUrl = '/api/v1/groups/{groupId}/members/{userId}/payment-details'
const sendTo = async () =>
  within(await screen.findByRole('region', { name: 'Send it to' }))

it('says where to send it, and copies the number', async () => {
  const user = userEvent.setup()
  const copied = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  mockGet(detailsUrl, [
    kofisMomo,
    { ...kofisMomo, id: 'bank', service: 'Ecobank', number: '1441 0001-2345' },
  ])
  await openApp(form)
  const part = await sendTo()
  const rows = await part.findAllByRole('listitem')
  expect(rows.map((row) => row.textContent)).toEqual([
    'MTN MoMo 020 555 0178 Kofi MensahCopy number',
    'Ecobank 1441 0001-2345 Kofi MensahCopy number',
  ])
  await user.click(part.getByRole('button', { name: 'Copy number, Ecobank' }))
  expect(copied).toHaveBeenCalledExactlyOnceWith('144100012345')
  const said = await screen.findByText('Number copied')
  expect(said.closest('[role=status]')).toBeInTheDocument()
  // Nothing was recorded by it.
  expect(screen.queryByRole('alert')).toBeNull()
})

it('says so when the number can’t be copied', async () => {
  const user = userEvent.setup()
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('no'))
  await openApp(form)
  const part = await sendTo()
  await user.click(await part.findByRole('button', { name: /^Copy number/ }))
  expect(await screen.findByText(/^Couldn’t copy it/)).toBeInTheDocument()
})

it('points out what changed a short while ago', async () => {
  mockGet(detailsUrl, [
    {
      ...kofisMomo,
      changedAt: '2026-12-24T10:00:00Z',
      changedRecently: true,
    },
  ])
  await openApp(form)
  expect(
    await screen.findByText(
      'Changed 2 days ago. Check with Kofi before you send anything.',
    ),
  ).toBeVisible()
})

it('says that nothing was added, and how to ask', async () => {
  mockGet(detailsUrl, [])
  mockGet('/api/v1/groups/{groupId}', {
    ...group,
    members: [ama, { ...kofi, phoneNumber: '+233205550178' }, esi],
  })
  await openApp(form)
  const part = await sendTo()
  expect(
    await part.findByText(
      'Kofi hasn’t added where to send it. Ask them first.',
    ),
  ).toBeVisible()
  expect(
    await part.findByRole('link', { name: /^Message on WhatsApp/ }),
  ).toHaveAttribute('href', 'https://wa.me/233205550178')
})

it('offers no message to someone whose number doesn’t show', async () => {
  mockGet(detailsUrl, [])
  await openApp(form)
  await (await sendTo()).findByText(/^Kofi hasn’t added/)
  expect(screen.queryByRole('link', { name: /WhatsApp/ })).toBeNull()
})

it('leaves the part out when the API refuses', async () => {
  mockGetError(detailsUrl, errors.accessDenied)
  await openApp(form)
  await amount()
  await waitFor(() =>
    expect(screen.queryByRole('region', { name: 'Send it to' })).toBeNull(),
  )
  expect(screen.queryByRole('alert')).toBeNull()
  expect(record()).toBeEnabled()
})

it('keeps the form working when it can’t be loaded', async () => {
  mockGetError(detailsUrl, errors.rateLimited)
  const sent = mockPost(url, toKofi)
  await openApp(form)
  const part = await sendTo()
  expect(await part.findByRole('alert')).toHaveTextContent(
    'Couldn’t load where to send it.',
  )
  await userEvent.type(reference(), 'MP1')
  mockGet(detailsUrl, [kofisMomo])
  await userEvent.click(part.getByRole('button', { name: 'Try again' }))
  expect(await part.findByText('020 555 0178')).toBeVisible()
  // Trying again isn't recording it.
  expect(sent).toHaveLength(0)
  expect(reference()).toHaveValue('MP1')
  await userEvent.click(record())
  await waitFor(() => expect(sent).toHaveLength(1))
})

it('asks again each time, and keeps the details nowhere', async () => {
  const logged = (['log', 'info', 'warn', 'error', 'debug'] as const).map(
    (level) => vi.spyOn(console, level),
  )
  const router = await openApp(form)
  expect(await screen.findByText('020 555 0178')).toBeVisible()
  await act(() => router.navigate(`${home}/balances`))
  await waitFor(() =>
    expect(screen.queryByText('020 555 0178')).not.toBeInTheDocument(),
  )
  mockGet(detailsUrl, [{ ...kofisMomo, number: '020 555 0199' }])
  await act(() => router.navigate(form))
  expect(await screen.findByText('020 555 0199')).toBeVisible()
  expect(screen.queryByText('020 555 0178')).toBeNull()

  const kept = JSON.stringify([
    { ...localStorage },
    { ...sessionStorage },
    router.state.location,
    logged.map(({ mock }) => mock.calls),
  ])
  expect(kept).not.toMatch(/020 ?555/)
  expect(kept).not.toContain('MTN')
})
