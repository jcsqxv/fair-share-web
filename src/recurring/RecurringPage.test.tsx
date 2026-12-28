import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { queryClient } from '@/app/queryClient'
import { ama, esi, group, kofi, recurring, yaw } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError, mockPost, mockPut } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}/recurring-expenses/{id}'
const page = `/groups/${group.id}/recurring-expenses/${recurring.id}`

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

const open = async (changes: Partial<typeof recurring> = {}) => {
  mockGet(url, { ...recurring, ...changes })
  const router = await openApp(page)
  await screen.findByRole('heading', { level: 1, name: 'Rent' })
  return router
}
const button = (name: string) => screen.getByRole('button', { name })
const asUser = ({ userId, displayName }: typeof yaw) => ({
  id: userId,
  displayName,
})
const share = (person: typeof yaw, amount: number | null = null) => ({
  user: asUser(person),
  amount,
})
const paused = {
  status: 'PAUSED',
  nextDueDate: null,
  pausedReason: null,
} as const
const withoutYaw = {
  ...paused,
  pausedReason: 'Yaw Darko is not an active member of the group.',
  pausedMembers: [asUser(yaw)],
  splits: [share(ama), share(kofi), share(yaw)],
}

it('looks like the expenses it adds, with when they come', async () => {
  await open({ notes: 'To the landlord.' })
  expect(
    screen.getByText(
      'Recurring, every month on the 1st. Next on 1 January 2027.',
    ),
  ).toBeVisible()
  const total = screen.getByRole('region', { name: 'Total' })
  expect(total).toHaveTextContent(/GHS\s2,400\.00/)
  expect(total).toHaveTextContent('You pay, split equally')
  expect(total).toHaveTextContent('Your share 800.00')
  expect(
    within(screen.getByRole('region', { name: 'What it changes each time' }))
      .getAllByRole('listitem')
      .map((row) => row.textContent),
  ).toEqual([
    'You get back You pay 2,400.00, and 800.00 is your own part 1,600.00',
    'Kofi owes Kofi pays nothing towards this 800.00',
    'Esi owes Esi pays nothing towards this 800.00',
  ])
  const when = screen.getByRole('region', { name: 'When' })
  expect(when).toHaveTextContent('RepeatsEvery month on the 1st')
  expect(when).toHaveTextContent(
    'Next1 January 20271 February 20271 March 2027',
  )
  expect(when).toHaveTextContent('Stops afterIt doesn’t')
  expect(screen.getByText('To the landlord.')).toBeVisible()
})

it('pauses, and starts again', async () => {
  const pauses = mockPost(`${url}/pause`, { ...recurring, ...paused })
  await open()
  mockGet(url, { ...recurring, ...paused })
  await userEvent.click(button('Pause'))
  expect(
    await screen.findByText(/the dates it misses are skipped/),
  ).toBeVisible()
  expect(pauses).toHaveLength(1)
  expect(screen.getByText('Rent is paused')).toBeVisible()

  const resumes = mockPost(`${url}/resume`, recurring)
  mockGet(url, recurring)
  await userEvent.click(button('Start again'))
  expect(await screen.findByText(/^Recurring, every month/)).toBeVisible()
  expect(resumes).toHaveLength(1)
  expect(
    screen.getByText('Rent is on again. Next on 1 January 2027'),
  ).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
})

it('starts again when pausing is undone', async () => {
  mockPost(`${url}/pause`, { ...recurring, ...paused })
  const resumes = mockPost(`${url}/resume`, recurring)
  await open()
  mockGet(url, { ...recurring, ...paused })
  await userEvent.click(button('Pause'))
  await screen.findByText('Rent is paused')
  mockGet(url, recurring)
  await userEvent.click(button('Undo'))
  expect(await screen.findByText(/^Recurring, every month/)).toBeVisible()
  expect(resumes).toHaveLength(1)
})

it('asks before it stops for good', async () => {
  const sent = mockPost(`${url}/end`, {
    ...recurring,
    status: 'ENDED',
    nextDueDate: null,
  })
  const router = await open()
  await userEvent.click(button('Stop for good'))
  expect(screen.getByText('Expenses it already added stay.')).toBeVisible()
  expect(sent).toHaveLength(0)
  await userEvent.click(button('Stop it'))
  await waitFor(() =>
    expect(router.state.location.pathname).toBe(`/groups/${group.id}`),
  )
  expect(sent).toHaveLength(1)
})

it.each([
  [
    'a member',
    {},
    {
      ...group,
      activeMembers: [{ ...ama, role: 'MEMBER' as const }, kofi, esi],
    },
  ],
  ['an archived group', {}, { ...group, status: 'ARCHIVED' as const }],
  [
    'one that has stopped',
    { status: 'ENDED' as const, nextDueDate: null },
    group,
  ],
])('offers no changes to %s', async (_, changes, inGroup) => {
  mockGet('/api/v1/groups/{groupId}', inGroup)
  await open({ createdBy: asUser(kofi), ...changes })
  for (const name of ['Pause', 'Start again', 'Stop for good']) {
    expect(screen.queryByRole('button', { name })).toBeNull()
  }
  expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull()
})

it('takes off someone who left, then starts again', async () => {
  const puts = mockPut(url, { ...recurring, ...paused })
  const resumes = mockPost(`${url}/resume`, recurring)
  await open(withoutYaw)
  expect(screen.getByText(/^Yaw Darko left the group/)).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Start again' })).toBeNull()
  mockGet(url, recurring)
  await userEvent.click(button('Take Yaw Darko off and start again'))
  expect(await screen.findByText(/^Recurring, every month/)).toBeVisible()
  expect(resumes).toHaveLength(1)
  expect(puts[0]?.body).toMatchObject({
    amount: 240000,
    payers: [{ userId: ama.userId }],
    splits: [{ userId: ama.userId }, { userId: kofi.userId }],
    dayOfMonth: 1,
    startDate: '2026-02-01',
  })
})

it('says it is still paused when only starting again fails', async () => {
  const off = {
    ...recurring,
    ...paused,
    splits: [share(ama), share(kofi)],
  }
  mockPut(url, off)
  mockPost(`${url}/resume`, 'no connection')
  await open(withoutYaw)
  mockGet(url, off)
  await userEvent.click(button('Take Yaw Darko off and start again'))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'They were taken off, but it’s still paused.',
  )
  expect(button('Start again')).toBeEnabled()
})

it('doesn’t say anyone was taken off when that fails', async () => {
  mockPut(url, errors.rateLimited)
  await open(withoutYaw)
  await userEvent.click(button('Take Yaw Darko off and start again'))
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('Too many requests')
  expect(alert).not.toHaveTextContent('taken off')
})

it('doesn’t take anyone off one that someone changed meanwhile', async () => {
  const puts = mockPut(url, errors.editConflict)
  const resumes = mockPost(`${url}/resume`, recurring)
  await open({ ...withoutYaw, version: 4 })
  await userEvent.click(button('Take Yaw Darko off and start again'))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Someone changed this meanwhile. Check it, then try again.',
  )
  expect(puts[0]?.body).toMatchObject({ version: 4 })
  expect(resumes).toHaveLength(0)
})

it.each([
  [
    'had an exact share',
    {
      splitType: 'EXACT' as const,
      splits: [share(ama, 140000), share(yaw, 100000)],
    },
  ],
  ['paid', { payers: [share(yaw)] }],
])('leads to the form when who left %s', async (_, changes) => {
  await open({ ...withoutYaw, ...changes })
  expect(
    screen.getByRole('link', { name: 'Change who’s on it' }),
  ).toHaveAttribute('href', `${page}/edit`)
  expect(screen.queryByRole('button', { name: /^Take/ })).toBeNull()
})

it('says what went wrong while loading', async () => {
  mockGetError(url, errors.accessDenied)
  await openApp(page)
  expect(await screen.findByRole('heading', { level: 1 })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull()
})

const edit = async (changes: Partial<typeof recurring> = {}) => {
  mockGet(url, { ...recurring, ...changes })
  await openApp(`${page}/edit`)
  await screen.findByLabelText('What for?')
}
const row = (label: string) =>
  screen.getByRole('button', { name: new RegExp(`^${label} `) })
const save = () => userEvent.click(button('Save changes'))

it('edits it for the future, and keeps its schedule', async () => {
  const sent = mockPut(url, { ...recurring, version: 2 })
  await edit()
  expect(
    screen.getByText(/only apply to the expenses it adds from now on/),
  ).toBeVisible()
  expect(row('Next one')).toHaveAccessibleName('Next one 1 January 2027')
  expect(row('Recurring')).toHaveAccessibleName(
    'Recurring Every month on the 1st',
  )
  expect(screen.queryByRole('button', { name: /^Photos/ })).toBeNull()
  expect(screen.queryByRole('radio', { name: 'Never' })).toBeNull()
  await userEvent.clear(screen.getByLabelText('How much?'))
  await userEvent.type(screen.getByLabelText('How much?'), '2500')
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toEqual({
    title: 'Rent',
    amount: 250000,
    currency: 'GHS',
    category: 'Home',
    notes: null,
    payers: [{ userId: ama.userId }],
    splitType: 'EQUAL',
    splits: [
      { userId: ama.userId },
      { userId: kofi.userId },
      { userId: esi.userId },
    ],
    frequency: 'MONTHLY',
    dayOfMonth: 1,
    startDate: '2026-02-01',
    endDate: null,
    version: 1,
  })

  await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(sent).toHaveLength(2))
  expect(sent[1]?.body).toEqual({
    ...(sent[0]?.body as object),
    amount: recurring.amount,
    version: 2,
  })
})

it('starts over from another date', async () => {
  const sent = mockPut(url, recurring)
  await edit()
  await userEvent.click(row('Next one'))
  const date = screen.getByLabelText('Next one')
  await userEvent.clear(date)
  await userEvent.type(date, '2027-01-15')
  await userEvent.click(row('Recurring'))
  await userEvent.click(screen.getByRole('radio', { name: 'Every week' }))
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({
    frequency: 'WEEKLY',
    dayOfMonth: null,
    startDate: '2027-01-15',
  })
})

it('leaves the money of someone who left to be assigned', async () => {
  const sent = mockPut(url, recurring)
  await edit({
    ...withoutYaw,
    payers: [share(yaw)],
    splitType: 'EXACT',
    splits: [share(ama, 140000), share(yaw, 100000)],
  })
  expect(screen.getByText('Choose who paid')).toBeVisible()
  expect(screen.getByText('1,000.00 left')).toBeVisible()
  await save()
  expect(sent).toHaveLength(0)
})

const theirs = {
  ...recurring,
  title: 'Rent and water',
  startDate: '2026-03-15',
  dayOfMonth: 15,
  nextDueDate: '2027-01-15',
  version: 2,
}
const title = () => screen.getByLabelText('What for?')
/** Types a title, and has it refused as Kofi saved first. */
const collide = async () => {
  const sent = mockPut(url, errors.editConflict)
  await edit()
  await userEvent.type(title(), '!')
  mockGet(url, theirs)
  await act(() => queryClient.invalidateQueries())
  await save()
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(
    'Someone changed this while you were editing.',
  )
  expect(alert).toHaveFocus()
  expect(title()).toHaveValue('Rent!')
  expect(sent.map(({ body }) => body)).toEqual([
    expect.objectContaining({ title: 'Rent!', version: 1 }),
  ])
}

it('starts again from what someone else saved first', async () => {
  await collide()
  await userEvent.click(button('See their version'))
  await waitFor(() => expect(title()).toHaveValue('Rent and water'))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(row('Next one')).toHaveAccessibleName('Next one 15 January 2027')
  const sent = mockPut(url, { ...theirs, version: 3 })
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toMatchObject({
    title: 'Rent and water',
    startDate: '2026-03-15',
    version: 2,
  })
})

it('saves over it with a start date the API takes', async () => {
  await collide()
  const sent = mockPut(url, { ...recurring, version: 3 })
  await userEvent.click(button('Save mine anyway'))
  await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(sent).toHaveLength(2))
  // Not the past one it had, as that is no longer the one stored.
  expect(sent[0]?.body).toMatchObject({
    title: 'Rent!',
    dayOfMonth: 1,
    startDate: '2027-01-01',
    version: 2,
  })
  expect(sent[1]?.body).toMatchObject({ title: 'Rent and water', version: 3 })
})

it.each(['Save mine anyway', 'See their version'])(
  'offers only the way back when it has stopped, after %s',
  async (choice) => {
    await collide()
    mockGet(url, { ...theirs, status: 'ENDED', nextDueDate: null, version: 3 })
    mockPut(url, errors.recurringEnded)
    await userEvent.click(button(choice))
    expect(
      await screen.findByText(/^This has been stopped for good/),
    ).toBeVisible()
    expect(title()).toHaveValue('Rent!')
    expect(screen.queryByRole('button', { name: /^Save/ })).toBeNull()
    await userEvent.click(button('Back to the recurring expense'))
    expect(await screen.findByText(/^Recurring, stopped/)).toBeVisible()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  },
)
