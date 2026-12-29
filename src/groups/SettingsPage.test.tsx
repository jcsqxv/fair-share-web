import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import {
  balancesOf,
  debt,
  esi,
  flatBalances,
  group,
  groups,
  kofi,
  pageOf,
  settlement,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockAction, mockGet, mockGetError, mockPatch } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}'
const home = `/groups/${group.id}`
const settings = `${home}/settings`

const withAdmins = (...admins: string[]) => ({
  ...group,
  activeMembers: group.activeMembers.map((one) => ({
    ...one,
    role: admins.includes(one.displayName)
      ? ('ADMIN' as const)
      : ('MEMBER' as const),
  })),
})
const twoAdmins = withAdmins('Ama Owusu', 'Kofi Mensah')
const asMember = withAdmins('Kofi Mensah')
const archived = { ...group, status: 'ARCHIVED' as const }

beforeEach(() => {
  mockGroup()
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
})

const press = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name }))
const confirm = async (name: string) =>
  userEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', {
      name,
    }),
  )
const nameField = () => screen.findByRole('textbox', { name: 'Group name' })
const descriptionField = () =>
  screen.findByRole('textbox', { name: /^Description/ })
const text = (element: HTMLElement) =>
  element.textContent.replace(/\s+/g, ' ').trim()

it('saves only what an admin changed', async () => {
  mockGet(url, { ...group, description: 'Rent', endDate: '2027-06-01' })
  const sent = mockPatch(url, group)
  await openApp(settings)
  await userEvent.clear(await nameField())
  await userEvent.type(await nameField(), ' Flat 5C ')
  await press('Save changes')
  expect(await screen.findByText('Changes saved')).toBeInTheDocument()
  expect(sent.map(({ body }) => body)).toEqual([{ name: 'Flat 5C' }])
})

it('clears a description, and sends nothing without a change', async () => {
  mockGet(url, { ...group, description: 'Rent' })
  const sent = mockPatch(url, group)
  await openApp(settings)
  await nameField()
  await press('Save changes')
  expect(await screen.findByText('Nothing to save')).toBeInTheDocument()
  expect(sent).toEqual([])
  await userEvent.clear(await descriptionField())
  await press('Save changes')
  expect(await screen.findByText('Changes saved')).toBeInTheDocument()
  expect(sent.map(({ body }) => body)).toEqual([{ description: '' }])
})

it('asks for a name, and shows what the API refuses', async () => {
  const sent = mockPatch(url, {
    status: 400,
    code: 'VALIDATION_ERROR',
    message: 'Validation failed',
    details: [{ field: 'name', message: 'must not contain line breaks' }],
  })
  await openApp(settings)
  await userEvent.clear(await nameField())
  await press('Save changes')
  expect(await nameField()).toHaveAccessibleDescription('Give the group a name')
  expect(await nameField()).toHaveFocus()
  expect(sent).toEqual([])
  await userEvent.type(await nameField(), 'Flat')
  expect(await nameField()).not.toHaveAttribute('aria-invalid')
  await press('Save changes')
  await waitFor(async () =>
    expect(await nameField()).toHaveAccessibleDescription(
      'must not contain line breaks',
    ),
  )
})

it('shows members only what they can use', async () => {
  mockGet(url, asMember)
  await openApp(settings)
  expect(
    await screen.findByText(
      'Only an admin can change the name and description.',
    ),
  ).toBeInTheDocument()
  expect(screen.getByText('Ghanaian cedi, GHS (GH₵)')).toBeInTheDocument()
  expect(
    await screen.findByRole('button', { name: 'Leave group' }),
  ).toBeInTheDocument()
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.getByRole('link', { name: /^Activity/ })).toHaveAttribute(
    'href',
    `${home}/activity`,
  )
  expect(screen.queryByRole('heading', { name: 'Archive' })).toBeNull()
})

it('leads to the activity', async () => {
  await openApp(settings)
  expect(
    await screen.findByRole('link', { name: /^Activity/ }),
  ).toHaveAttribute('href', `${home}/activity`)
})

it('leaves after asking, and never leads back', async () => {
  mockGet(url, twoAdmins)
  const sent = mockAction(`${url}/leave`, 'done')
  const router = await openApp('/')
  await userEvent.click(await screen.findByRole('link', { name: /^Flat 4B/ }))
  await userEvent.click(await screen.findByRole('link', { name: 'Settings' }))
  await press('Leave group')
  expect(sent).toEqual([])
  mockGet('/api/v1/groups', pageOf(groups.slice(1)))
  mockGetError(url, errors.accessDenied)
  await confirm('Leave')
  await screen.findByRole('link', { name: /^Lisbon trip/ })
  expect(router.state.location.pathname).toBe('/')
  await waitFor(() =>
    expect(screen.queryByRole('link', { name: /^Flat 4B/ })).toBeNull(),
  )
  expect(screen.queryByRole('button', { name: /^Back/ })).toBeNull()
  expect(sent).toHaveLength(1)
})

it('says everything that keeps someone in the group', async () => {
  mockGet(`${url}/balances`, flatBalances)
  mockGet(`${url}/settlements`, pageOf([settlement]))
  await openApp(settings)
  const reasons = await screen.findByText(/^You can’t leave yet/)
  await waitFor(() =>
    expect(text(reasons)).toBe(
      'You can’t leave yet: you are owed GHS 140.00, Kofi’s payment of GHS 50.00 to you isn’t confirmed yet and you’re the only admin.',
    ),
  )
  const href = (name: string) =>
    screen.getByRole('link', { name }).getAttribute('href')
  expect(href('See the balances')).toBe(`${home}/balances`)
  expect(href('See the payment')).toBe(`${home}/settlements/${settlement.id}`)
  expect(href('Make someone else admin')).toBe(`${home}/people`)
  expect(screen.queryByRole('button', { name: 'Leave group' })).toBeNull()
})

it('suggests archiving to the only member', async () => {
  mockGet(url, { ...group, activeMembers: group.activeMembers.slice(0, 1) })
  await openApp(settings)
  expect(
    await screen.findByText(/only member\. You can archive it instead/),
  ).toBeInTheDocument()
})

it('explains a refusal, and shows what changed meanwhile', async () => {
  mockGet(url, twoAdmins)
  mockAction(`${url}/leave`, errors.unsettledBalance)
  await openApp(settings)
  await press('Leave group')
  mockGet(`${url}/balances`, flatBalances)
  await confirm('Leave')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'You can’t leave until you’re square.',
  )
  expect(await screen.findByText(/^You can’t leave yet/)).toBeInTheDocument()
})

it('offers no way out while it can’t check', async () => {
  mockGet(url, twoAdmins)
  mockGetError(`${url}/balances`, errors.rateLimited)
  await openApp(settings)
  expect(
    await screen.findByText('Couldn’t check whether you can leave.'),
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^(Leave|Archive)/ })).toBeNull()
})

it('archives after asking', async () => {
  const sent = mockAction(`${url}/archive`, 'done')
  await openApp(settings)
  await press('Archive group')
  expect(sent).toEqual([])
  mockGet(url, archived)
  await confirm('Archive')
  const outcome = await screen.findByText('Flat 4B is archived')
  expect(outcome.closest('[role=status]')).toHaveFocus()
  expect(
    await screen.findByRole('button', { name: 'Reopen group' }),
  ).toBeInTheDocument()
  expect(screen.getByText('You can’t leave an archived group.')).toBeVisible()
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(sent).toHaveLength(1)

  const reopened = mockAction(`${url}/reactivate`, 'done')
  mockGet(url, group)
  await press('Undo')
  expect(
    await screen.findByRole('button', { name: 'Archive group' }),
  ).toBeInTheDocument()
  expect(reopened).toHaveLength(1)
})

it('archives only once everyone is square', async () => {
  mockGet(url, twoAdmins)
  mockGet(`${url}/balances`, balancesOf([debt(kofi, esi, 100)], []))
  await openApp(settings)
  expect(
    await screen.findByText('Everyone has to be square first.'),
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Archive group' })).toBeNull()
})

it('reopens an archived group', async () => {
  mockGet(url, archived)
  const sent = mockAction(`${url}/reactivate`, 'done')
  await openApp(settings)
  await screen.findByRole('button', { name: 'Reopen group' })
  mockGet(url, group)
  await press('Reopen group')
  expect(await screen.findByText('Flat 4B is open again')).toBeInTheDocument()
  expect(await nameField()).toHaveValue('Flat 4B')
  expect(sent).toHaveLength(1)
})
