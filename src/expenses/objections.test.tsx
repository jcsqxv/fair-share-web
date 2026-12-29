import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import { queryClient } from '@/app/queryClient'
import {
  ama,
  esi,
  groceries as withComments,
  group,
  kofi,
  objection,
  taxi as taxiWithComments,
  withObjections,
  yaw,
} from '@/test/data'
import { errors, type MockError } from '@/test/errors'
import { mockGet, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

// Without the field for comments, so that the only one is about the objection.
const groceries = { ...withComments, canComment: false }
const taxi = { ...taxiWithComments, canComment: false }

const url = '/api/v1/groups/{groupId}/expenses/{expenseId}'
const objectUrl = `${url}/objections` as const
const stepUrl = `${objectUrl}/{objectionId}` as const
const page = `/groups/${group.id}/expenses/taxi-home`

beforeEach(() => mockGroup())

const user = ({ userId, displayName }: typeof kofi) => ({
  id: userId,
  displayName,
})
const open = async (expense: typeof taxi, inGroup = group) => {
  mockGet(url, expense)
  mockGet('/api/v1/groups/{groupId}', inGroup)
  const router = await openApp(page)
  await screen.findByRole('heading', { level: 1, name: expense.title })
  return router
}
const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => userEvent.click(button(name))
const block = (name: string) => screen.findByRole('region', { name })
const field = () => screen.getByRole('textbox')
const changes = () =>
  within(screen.getByRole('region', { name: 'What it changes' }))
    .getAllByRole('listitem')
    .map((row) => row.textContent)
const refusal = (code: string, status = 400): MockError => ({
  status,
  code,
  message: 'The API’s own words',
  details: [],
})

const why = 'I walked home that evening.'
const own = withObjections(taxi, objection(ama, why))
const answered = withObjections(
  taxi,
  objection(ama, why, {
    status: 'ANSWERED',
    answer: 'You got out at the junction.',
    answeredBy: user(kofi),
    canInsist: true,
  }),
)
const insisted = withObjections(taxi, {
  ...answered.objections[0]!,
  status: 'INSISTED',
  insistedAt: '2026-12-26T12:00:00Z',
  canInsist: false,
})
const accepted = {
  ...withObjections(
    taxi,
    objection(ama, why, {
      status: 'ACCEPTED',
      endedAt: '2026-12-26T12:00:00Z',
      canAccept: false,
    }),
  ),
  canObject: false,
}
const kofis = objection(kofi, 'I was away that week.', { canAnswer: true })
const theirs = withObjections(groceries, kofis)

it('puts the person’s share on hold, with their reason', async () => {
  await open(taxi)
  await press('This isn’t right')
  expect(field()).toHaveFocus()
  expect(field()).toHaveAccessibleName(
    'Kofi and the rest of Flat 4B can read this',
  )
  expect(field()).toHaveAccessibleDescription(
    'Your 30.00 goes on hold, so you don’t owe it until this is sorted out. Nothing changes for Esi.',
  )
  await press('Put my share on hold')
  expect(field()).toHaveAccessibleDescription(/^Write what isn’t right/)
  const sent = mockPost(objectUrl, own)
  mockGet(url, own)
  await userEvent.type(field(), ` ${why} `)
  await press('Put my share on hold')

  const mine = await block('Your 30.00 is on hold')
  expect(mine).toHaveTextContent(`“${why}”`)
  expect(mine).toHaveTextContent(
    'Kofi can correct the expense or answer you. If it was right after all, say so here.',
  )
  expect(sent.map(({ body }) => body)).toEqual([{ reason: why, version: 1 }])
  expect(changes()).toEqual([
    'On hold for you You say this isn’t right 30.00',
    'Kofi gets back 30.00 more is on hold 30.00',
    'Esi owes Esi paid nothing towards this 30.00',
  ])
  expect(screen.queryByRole('textbox')).toBeNull()
})

it('goes by the API for who may object', async () => {
  await open({ ...taxi, canObject: false })
  expect(screen.queryByText('Is something wrong here?')).toBeNull()
})

it('says that the whole expense goes on hold when a payer objects', async () => {
  await open({
    ...groceries,
    title: 'Taxi home',
    canObject: true,
    createdBy: user(kofi),
  })
  await press('This isn’t right')
  expect(field()).toHaveAccessibleDescription(/the whole expense goes on hold/)
  expect(button('Put the expense on hold')).toBeVisible()
})

it('shows the new version before it sends what was written', async () => {
  await open(taxi)
  const sent = mockPost(objectUrl, [errors.editConflict, own])
  await press('This isn’t right')
  await userEvent.type(field(), why)
  mockGet(url, { ...taxi, title: 'Taxi to town', version: 2 })
  await press('Put my share on hold')

  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('This expense was changed in the meantime')
  await waitFor(() => expect(alert).toHaveFocus())
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    'Taxi to town',
  )
  expect(field()).toHaveValue(why)
  mockGet(url, own)
  await press('Put my share on hold')
  await block('Your 30.00 is on hold')
  expect(sent.map(({ body }) => body)).toEqual([
    { reason: why, version: 1 },
    { reason: why, version: 2 },
  ])
})

it('also says so when a newer copy loaded on its own', async () => {
  await open(taxi)
  await press('This isn’t right')
  await userEvent.type(field(), why)
  mockGet(url, { ...taxi, version: 2, canObject: false })
  await act(() => queryClient.invalidateQueries())
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'you can’t object to it as it is now',
  )
  expect(field()).toHaveValue(why)
  expect(
    screen.queryByRole('button', { name: 'Put my share on hold' }),
  ).toBeNull()
})

it.each([
  ['ALREADY_SETTLED_UP', 'You’ve settled up since'],
  ['FORMER_MEMBER_BALANCE', 'Someone in this expense has left the group'],
])('says in plain words why it is refused: %s', async (code, words) => {
  await open(taxi)
  mockPost(objectUrl, refusal(code))
  await press('This isn’t right')
  await userEvent.type(field(), why)
  mockGet(url, { ...taxi, canObject: false })
  await press('Put my share on hold')
  expect(await screen.findByRole('alert')).toHaveTextContent(words)
  expect(field()).toHaveValue(why)
  expect(screen.queryByText(/API’s own words/)).toBeNull()
})

it('can be sent again when no answer came', async () => {
  await open(taxi)
  mockPost(objectUrl, ['no connection', own])
  await press('This isn’t right')
  await userEvent.type(field(), why)
  await press('Put my share on hold')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'We can’t tell whether that was saved',
  )
  mockGet(url, own)
  await press('Put my share on hold')
  await block('Your 30.00 is on hold')
})

it('asks before a half-written reason is lost', async () => {
  const router = await open(taxi)
  await press('This isn’t right')
  await press('Go back')
  expect(button('This isn’t right')).toHaveFocus()

  await press('This isn’t right')
  await userEvent.type(field(), why)
  await act(() => router.navigate('/'))
  expect(await screen.findByRole('alertdialog')).toHaveTextContent(
    'Leave without saving?',
  )
  await press('Keep editing')
  expect(field()).toHaveValue(why)
  await press('Go back')
  await press('Leave')
  await waitFor(() => expect(button('This isn’t right')).toHaveFocus())
})

it('answers someone once', async () => {
  await open(theirs)
  const one = await block('Kofi says this isn’t right')
  expect(one).toHaveTextContent('“I was away that week.”')
  expect(one).toHaveTextContent(
    'Kofi’s 100.00 is on hold. If there’s a mistake, edit the expense. If it’s right, answer Kofi and add the receipt.',
  )
  expect(changes()).toEqual([
    'You get back 100.00 more is on hold 100.00',
    'On hold for Kofi Kofi says this isn’t right 100.00',
    'Esi owes Esi paid nothing towards this 100.00',
  ])
  await press('Answer Kofi')
  expect(field()).toHaveAccessibleName('Your answer, for everyone in Flat 4B')
  expect(field()).toHaveAccessibleDescription(
    'You can answer once. After that Kofi decides, or you edit the expense.',
  )
  const after = withObjections(groceries, {
    ...kofis,
    status: 'ANSWERED',
    answer: 'The receipt is here.',
    answeredBy: user(ama),
    canAnswer: false,
  })
  const sent = mockPost(`${stepUrl}/answer`, after)
  mockGet(url, after)
  await userEvent.type(field(), 'The receipt is here.')
  await press('Send my answer')
  await waitFor(() =>
    expect(one).toHaveTextContent('You answered: “The receipt is here.”'),
  )
  expect(sent.map(({ body }) => body)).toEqual([
    { answer: 'The receipt is here.' },
  ])
  expect(screen.queryByRole('button', { name: 'Answer Kofi' })).toBeNull()
})

it('keeps an answer that came too late', async () => {
  await open(theirs)
  await press('Answer Kofi')
  await userEvent.type(field(), 'The receipt is here.')
  mockPost(`${stepUrl}/answer`, refusal('INVALID_STATE_TRANSITION'))
  mockGet(url, {
    ...groceries,
    objections: [
      { ...kofis, canAnswer: false, endedAt: '2026-12-26T12:00:00Z' },
    ],
  })
  await press('Send my answer')
  expect(await block('Kofi’s objection has ended')).toHaveTextContent(
    'This changed in the meantime',
  )
  expect(field()).toHaveValue('The receipt is here.')
  expect(screen.queryByRole('button', { name: 'Send my answer' })).toBeNull()
})

it('can still say no after an answer', async () => {
  await open(answered)
  const one = await block('Kofi answered you')
  expect(one).toHaveTextContent('“You got out at the junction.”')
  expect(one).toHaveTextContent(
    `You wrote: “${why}” Your 30.00 stays on hold until you decide.`,
  )
  mockPost(`${stepUrl}/insist`, insisted)
  mockGet(url, insisted)
  await press('Still not right')
  expect(await block('Your 30.00 is on hold')).toHaveTextContent(
    'You said it still isn’t right.',
  )
  expect(button('It’s right after all')).toBeVisible()
})

it('asks once more before it counts again', async () => {
  await open(insisted)
  const sent = mockPost(`${stepUrl}/accept`, accepted)
  await press('It’s right after all')
  expect(screen.getByRole('alertdialog')).toHaveTextContent(
    'Your share counts again, so you owe Kofi 30.00. You can only object again if the expense is changed.',
  )
  await press('Go back')
  expect(sent).toHaveLength(0)
  await press('It’s right after all')
  mockGet(url, accepted)
  await press('Yes, it’s right')
  await waitFor(() =>
    expect(changes()[0]).toBe('You owe You paid nothing towards this 30.00'),
  )
  expect(screen.queryByText(/on hold/)).toBeNull()
})

it('has a block for each, and says when all of it is on hold', async () => {
  await open(
    withObjections(
      taxi,
      objection(ama, why),
      objection(kofi, 'It cost less.', { canAccept: false }),
    ),
  )
  await block('Your 30.00 is on hold')
  expect(await block('Kofi says this isn’t right')).toHaveTextContent(
    'Kofi paid for this, so the whole expense is on hold.',
  )
  expect(changes()).toEqual([
    'On hold for you You say this isn’t right 30.00',
    'On hold for Kofi Kofi says this isn’t right 60.00',
    'On hold for Esi Esi would owe this 30.00',
  ])
  // Its own objection isn't all that holds it.
  await press('It’s right after all')
  expect(screen.getByRole('alertdialog')).toHaveTextContent(
    'The expense stays on hold, because Kofi, who paid for it, says it isn’t right.',
  )
})

it('shows others the same without buttons', async () => {
  await open(
    withObjections(
      { ...taxi, canObject: false },
      objection(esi, 'I wasn’t there.', { canAccept: false }),
    ),
    { ...group, activeMembers: [{ ...ama, role: 'MEMBER' }, kofi, esi] },
  )
  const one = await block('Esi says this isn’t right')
  expect(one).toHaveTextContent('Esi’s 30.00 is on hold.')
  expect(within(one).queryByRole('button')).toBeNull()
})

it('only says that it’s on hold when nobody objects any more', async () => {
  const [first, ...others] = taxi.splits
  await open({
    ...taxi,
    canObject: false,
    groupAmountOnHold: 3000,
    payers: [{ ...taxi.payers[0]!, groupAmountOnHold: 3000 }],
    splits: [
      {
        ...first!,
        userId: yaw.userId,
        displayName: yaw.displayName,
        groupAmountOnHold: 3000,
      },
      ...others,
    ],
    objections: [
      objection(yaw, 'I wasn’t there.', {
        status: 'ACCEPTED',
        endedAt: '2026-12-26T12:00:00Z',
      }),
    ],
  })
  expect((await block('30.00 is on hold')).textContent).toBe('30.00 is on hold')
  expect(changes()).toContain('On hold for Yaw (left) Yaw would owe this 30.00')
})

it('shows no objection on a deleted expense', async () => {
  await open({ ...own, deleted: true })
  expect(screen.queryByText(/on hold/)).toBeNull()
})

it('says in the form what saving does to it', async () => {
  mockGet(url, theirs)
  await openApp(`${page}/edit`)
  expect(
    await screen.findByText(/^Kofi says this isn’t right/),
  ).toHaveTextContent(
    'Kofi says this isn’t right, so 100.00 of it is on hold. If you change what Kofi paid or owes, or who paid, saving ends their objection. Any other change leaves it on hold.',
  )
})
