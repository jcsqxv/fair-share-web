import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'

import { userManager } from '@/auth/session'
import {
  account,
  ama,
  balancesOf,
  debt,
  groceries,
  group,
  kofi,
  pageOf,
  recurring,
  settlement,
} from '@/test/data'
import { mockGet, mockPatch, mockPost, mockPut } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const home = `/groups/${group.id}`
const add = `${home}/expenses/new`

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date('2026-12-26T12:00:00Z'),
    toFake: ['Date'],
  })
  mockGroup()
  mockGet('/api/v1/groups', pageOf([]))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const question = () =>
  screen.queryByRole('alertdialog', { name: 'Leave without saving?' })
const answer = (name: 'Keep editing' | 'Leave') =>
  userEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name }),
  )
const cancel = () =>
  userEvent.click(screen.getByRole('link', { name: 'Cancel' }))
const press = (name: string | RegExp) =>
  userEvent.click(screen.getByRole('button', { name }))
const field = (label: string) => screen.findByLabelText(label)
/** Whether a reload or closing the tab would get the browser's question. */
const holdsTheTab = () =>
  !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

it('asks on Cancel, and keeps what was typed', async () => {
  const router = await openApp(add)
  await userEvent.type(await field('What for?'), 'Groceries')
  await cancel()
  expect(question()).toHaveAccessibleDescription('Your changes will be lost.')

  await answer('Keep editing')
  expect(question()).not.toBeInTheDocument()
  expect(router.state.location.pathname).toBe(add)
  expect(screen.getByLabelText('What for?')).toHaveValue('Groceries')
  expect(screen.getByRole('link', { name: 'Cancel' })).toHaveFocus()

  await cancel()
  await answer('Leave')
  await waitFor(() => expect(router.state.location.pathname).toBe(home))
})

it('asks every time Back is pressed', async () => {
  const router = await openApp(home)
  await router.navigate(add)
  await userEvent.type(await field('What for?'), 'Groceries')

  for (const _ of [1, 2]) {
    await router.navigate(-1)
    await waitFor(() => expect(question()).toBeInTheDocument())
    await answer('Keep editing')
    expect(router.state.location.pathname).toBe(add)
  }
  await router.navigate(-1)
  await waitFor(() => expect(question()).toBeInTheDocument())
  await answer('Leave')
  await waitFor(() => expect(router.state.location.pathname).toBe(home))
})

it('doesn’t ask with nothing typed, or only a row opened', async () => {
  const router = await openApp(add)
  await field('What for?')
  await userEvent.click(screen.getByRole('button', { name: /^Shared by / }))
  expect(holdsTheTab()).toBe(false)
  await cancel()
  await waitFor(() => expect(router.state.location.pathname).toBe(home))
  expect(question()).not.toBeInTheDocument()
})

it('counts a chosen photo as a change', async () => {
  await openApp(add)
  await field('What for?')
  await userEvent.click(screen.getByRole('button', { name: /^Photos / }))
  await userEvent.upload(
    screen.getByLabelText('Add photos'),
    new File(['photo'], 'receipt.jpg', { type: 'image/jpeg' }),
  )
  expect(holdsTheTab()).toBe(true)
  await cancel()
  expect(question()).toBeInTheDocument()
})

it('doesn’t ask after adding an expense', async () => {
  mockPost('/api/v1/groups/{groupId}/expenses', groceries)
  const router = await openApp(add)
  await userEvent.type(await field('What for?'), 'Groceries')
  await userEvent.type(screen.getByLabelText('How much?'), '300')
  await press('Save expense')
  await waitFor(() => expect(router.state.location.pathname).toBe(home))
  expect(question()).not.toBeInTheDocument()
})

it.each([
  ['an expense', `${home}/expenses/${groceries.id}/edit`],
  ['a recurring expense', `${home}/recurring-expenses/${recurring.id}/edit`],
])('asks about changes to %s, until they’re undone or saved', async (_, at) => {
  mockPut('/api/v1/groups/{groupId}/expenses/{expenseId}', groceries)
  mockPut('/api/v1/groups/{groupId}/recurring-expenses/{id}', recurring)
  const router = await openApp(at)
  const title = await field('What for?')
  const was = (title as HTMLInputElement).value

  await userEvent.type(title, '!')
  expect(holdsTheTab()).toBe(true)
  await userEvent.clear(title)
  await userEvent.type(title, was)
  expect(holdsTheTab()).toBe(false)

  await userEvent.type(title, '!')
  await press('Save changes')
  await waitFor(() => expect(router.state.location.pathname).not.toBe(at))
  expect(question()).not.toBeInTheDocument()
})

it('asks about a payment until it’s recorded', async () => {
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf([debt(ama, kofi, 6240)]),
  )
  mockPost('/api/v1/groups/{groupId}/settlements', settlement)
  const at = `${home}/settle?to=${kofi.userId}`
  const router = await openApp(at)
  await field('You paid Kofi')
  expect(holdsTheTab()).toBe(false)

  await userEvent.type(
    screen.getByLabelText('Reference, like a MoMo ID'),
    'ID 1',
  )
  await cancel()
  await answer('Keep editing')
  await press('Record payment')
  await waitFor(() =>
    expect(router.state.location.pathname).toContain('/settlements/'),
  )
  expect(question()).not.toBeInTheDocument()
})

it('asks about a new group until it’s created', async () => {
  mockPost('/api/v1/groups', group)
  const router = await openApp('/groups/new')
  const name = await field('Group name')
  await userEvent.type(name, 'Flat 4B')
  await cancel()
  await answer('Keep editing')

  await press('Create group')
  await waitFor(() => expect(router.state.location.pathname).toBe(home))
  expect(question()).not.toBeInTheDocument()
})

it('asks about a group’s details until they’re saved', async () => {
  mockPatch('/api/v1/groups/{groupId}', group)
  const router = await openApp(`${home}/settings`)
  const name = await field('Group name')
  expect(holdsTheTab()).toBe(false)
  await userEvent.type(name, ' north')
  await userEvent.click(screen.getByRole('link', { name: /^Activity/ }))
  await answer('Keep editing')

  // The group that comes back still has the old name, as a slow reload would.
  await press('Save changes')
  await screen.findByText('Changes saved')
  expect(holdsTheTab()).toBe(false)
  await userEvent.click(screen.getByRole('link', { name: /^Activity/ }))
  await waitFor(() =>
    expect(router.state.location.pathname).toBe(`${home}/activity`),
  )
})

it('asks about the profile until it’s saved', async () => {
  const renamed = { ...account, displayName: 'Ama Mensah' }
  mockPatch('/api/v1/account', renamed)
  await openApp('/account/profile')
  const name = await field('Your name')
  mockGet('/api/v1/account', renamed)
  await userEvent.clear(name)
  await userEvent.type(name, 'Ama Mensah')
  expect(holdsTheTab()).toBe(true)

  await press('Save changes')
  await screen.findByText('Changes saved')
  expect(holdsTheTab()).toBe(false)
})

it('doesn’t ask when the person signs out', async () => {
  const leave = vi.spyOn(userManager, 'signoutRedirect').mockResolvedValue()
  await openApp('/account/profile')
  await userEvent.type(await field('Your name'), ' B')

  await press(/your account$/)
  await press('Sign out')
  await userEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: 'Sign out',
    }),
  )
  await waitFor(() => expect(leave).toHaveBeenCalled())
  expect(holdsTheTab()).toBe(false)
})
