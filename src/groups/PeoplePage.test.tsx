import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import {
  balancesOf,
  esi,
  flatBalances,
  group,
  kofi,
  pageOf,
  settlement,
  wantsToJoin,
  yaw,
} from '@/test/data'
import { errors } from '@/test/errors'
import {
  mockDelete,
  mockGet,
  mockGetError,
  mockPatch,
  mockPost,
} from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}'
const people = `/groups/${group.id}/people`
const memberUrl = `${url}/members/{targetUserId}` as const
const requestUrl = `${url}/join-requests/{requestId}` as const

beforeEach(mockGroup)

const asMember = {
  ...group,
  activeMembers: group.activeMembers.map((one) => ({
    ...one,
    role: one === kofi ? ('ADMIN' as const) : ('MEMBER' as const),
  })),
}
const archived = { ...group, status: 'ARCHIVED' as const }

const members = async () =>
  within(await screen.findByRole('region', { name: /^\d+ members?$/ }))
const press = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name }))
const confirm = async (name: string) =>
  userEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', {
      name,
    }),
  )
const text = (element: HTMLElement) =>
  element.textContent.replace(/\s+/g, ' ').trim()

it('lists who is in the group now, with role and balance', async () => {
  mockGet(`${url}/balances`, flatBalances)
  await openApp(people)
  const list = await members()
  await waitFor(() =>
    expect(list.getAllByRole('listitem').map(text)).toEqual([
      'You Admin 140.00 You are owed',
      'Kofi Mensah Member 50.00 Owes',
      'Esi Boateng Member 90.00 Owes',
    ]),
  )
  expect(screen.queryByText(yaw.displayName)).not.toBeInTheDocument()
})

it('keeps the members when the balances fail', async () => {
  mockGetError(`${url}/balances`, errors.rateLimited)
  await openApp(people)
  expect(
    await screen.findByText('Couldn’t load who owes what.'),
  ).toBeInTheDocument()
  const list = await members()
  expect(list.getByText('Kofi Mensah')).toBeInTheDocument()
  expect(list.queryByText('Square')).not.toBeInTheDocument()
})

it('starts with twelve', async () => {
  mockGet(url, {
    ...group,
    activeMembers: [
      ...group.activeMembers,
      ...Array.from({ length: 11 }, (_, i) => ({
        ...esi,
        userId: `more-${i}`,
        displayName: `Person ${i}`,
      })),
    ],
  })
  await openApp(people)
  const list = await members()
  expect(list.getAllByRole('listitem')).toHaveLength(12)
  await userEvent.click(list.getByRole('button', { name: 'Show more' }))
  expect(list.getAllByRole('listitem')).toHaveLength(14)
})

it('lets nobody but admins manage people, and says who can invite', async () => {
  mockGet(url, asMember)
  mockGetError(`${url}/join-requests`, errors.accessDenied)
  mockGetError(`${url}/invites`, errors.accessDenied)
  await openApp(people)
  const list = await members()
  expect(
    await screen.findByText('Only admins can invite people. Ask Kofi.'),
  ).toBeInTheDocument()
  expect(list.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('makes someone an admin after asking', async () => {
  const sent = mockPatch(`${memberUrl}/role`, { ...kofi, role: 'ADMIN' })
  await openApp(people)
  await press(/^Kofi Mensah/)
  await press('Make admin')
  expect(sent).toEqual([])
  await confirm('Make admin')
  expect(await screen.findByText('Kofi is an admin now')).toBeInTheDocument()
  expect(sent.map(({ path, body }) => [path, body])).toEqual([
    [
      `/api/v1/groups/${group.id}/members/${kofi.userId}/role`,
      { role: 'ADMIN' },
    ],
  ])
})

it('stops someone being an admin after asking', async () => {
  mockGet(url, {
    ...group,
    activeMembers: group.activeMembers.map((one) => ({
      ...one,
      role: 'ADMIN' as const,
    })),
  })
  const sent = mockPatch(`${memberUrl}/role`, kofi)
  await openApp(people)
  await press(/^Kofi Mensah/)
  await press('Stop being admin')
  await confirm('Stop being admin')
  expect(await screen.findByText('Kofi is a member now')).toBeInTheDocument()
  expect(sent.map(({ body }) => body)).toEqual([{ role: 'MEMBER' }])
})

it('removes someone who is square after asking', async () => {
  const sent = mockDelete(memberUrl, 'deleted')
  await openApp(people)
  await press(/^Kofi Mensah/)
  await press('Remove')
  expect(sent).toEqual([])
  mockGet(url, {
    ...group,
    activeMembers: group.activeMembers.filter((one) => one !== kofi),
  })
  await confirm('Remove')
  const outcome = await screen.findByText('Kofi was removed')
  expect(outcome.closest('[role=status]')).toHaveFocus()
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: /^Kofi/ }),
    ).not.toBeInTheDocument(),
  )
  expect(sent).toHaveLength(1)
})

it('says what has to be settled before someone can be removed', async () => {
  mockGet(`${url}/balances`, flatBalances)
  await openApp(people)
  await press(/^Esi Boateng/)
  expect(text(await screen.findByText(/^Can’t be removed yet/))).toBe(
    'Can’t be removed yet: Esi owes GHS 90.00. See the balances',
  )
  expect(
    screen.getByRole('link', { name: 'See the balances' }),
  ).toHaveAttribute('href', `/groups/${group.id}/balances`)
  expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull()
})

it('leads to a payment that is still waiting', async () => {
  mockGet(`${url}/settlements`, pageOf([settlement]))
  await openApp(people)
  await press(/^Kofi Mensah/)
  expect(
    await screen.findByRole('link', { name: 'See the payment' }),
  ).toHaveAttribute('href', `/groups/${group.id}/settlements/${settlement.id}`)
})

it('explains a refusal, and shows what changed meanwhile', async () => {
  mockDelete(memberUrl, errors.unsettledBalance)
  await openApp(people)
  await press(/^Esi Boateng/)
  await press('Remove')
  mockGet(`${url}/balances`, flatBalances)
  await confirm('Remove')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'They can’t be removed until they’re square.',
  )
  expect(await screen.findByText(/^Can’t be removed yet/)).toBeInTheDocument()
})

it('counts who wants to join on the tab, and lets them in', async () => {
  mockGet(`${url}/join-requests`, [wantsToJoin])
  const sent = mockPost(`${requestUrl}/approve`, wantsToJoin)
  await openApp(people)
  expect(
    await screen.findByRole('link', { name: /1 person wants to join/ }),
  ).toHaveAttribute('href', people)
  expect(screen.getByText('Jude Addo wants to join')).toBeInTheDocument()
  await screen.findByRole('button', { name: 'Let Jude in' })
  mockGet(`${url}/join-requests`, [])
  await press('Let Jude in')
  const outcome = await screen.findByText('Jude Addo is in')
  expect(outcome.closest('[role=status]')).toHaveFocus()
  await waitFor(() =>
    expect(screen.queryByText('Jude Addo wants to join')).toBeNull(),
  )
  expect(screen.queryByRole('link', { name: /wants to join/ })).toBeNull()
  expect(sent).toHaveLength(1)
})

it('declines only once it can’t be taken back any more', async () => {
  mockGet(`${url}/join-requests`, [wantsToJoin])
  const sent = mockPost(`${requestUrl}/reject`, wantsToJoin)
  const router = await openApp(people)
  await press('Decline')
  expect(screen.getByText('Jude Addo won’t join')).toBeInTheDocument()
  expect(screen.queryByText('Jude Addo wants to join')).toBeNull()
  await press('Undo')
  expect(screen.getByText('Jude Addo wants to join')).toBeInTheDocument()

  await press('Decline')
  expect(sent).toEqual([])
  await act(() => router.navigate('/'))
  await waitFor(() => expect(sent).toHaveLength(1))
})

it('says on any page when declining failed', async () => {
  mockGet(`${url}/join-requests`, [wantsToJoin])
  mockPost(`${requestUrl}/reject`, errors.alreadyDecided)
  const router = await openApp(people)
  await press('Decline')
  await act(() => router.navigate(`/groups/${group.id}`))
  expect(await screen.findByText(/already answered or withdrawn/)).toBeVisible()
})

it('reloads when a request was answered meanwhile', async () => {
  mockGet(`${url}/join-requests`, [wantsToJoin])
  mockPost(`${requestUrl}/approve`, errors.alreadyDecided)
  await openApp(people)
  await screen.findByText('Jude Addo wants to join')
  mockGet(`${url}/join-requests`, [])
  await press('Let Jude in')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Jude Addo’s request was already answered or withdrawn.',
  )
  await waitFor(() =>
    expect(screen.queryByText('Jude Addo wants to join')).toBeNull(),
  )
})

it('changes nothing in an archived group, except to decline', async () => {
  mockGet(url, archived)
  mockGet(`${url}/join-requests`, [wantsToJoin])
  mockGet(`${url}/balances`, balancesOf([]))
  await openApp(people)
  expect(
    await screen.findByRole('button', { name: 'Decline' }),
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^(Let|Kofi|Make)/ })).toBeNull()
  expect(screen.queryByRole('heading', { name: /^Invite/ })).toBeNull()
})
