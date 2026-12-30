import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import {
  account,
  ama,
  balancesOf,
  esi,
  flatBalances,
  group,
  kofi,
  pageOf,
  settlement,
  toDo,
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
  mockPutAction,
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

it('counts nobody on the tab who wants into another group', async () => {
  mockGet(
    '/api/v1/account/to-do',
    toDo.map((one) => ({ ...one, groupId: 'lisbon' })),
  )
  await openApp(people)
  await members()
  expect(await screen.findByRole('link', { name: 'People' })).toBeVisible()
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
  // Their own row opens, for their phone number.
  expect(list.getAllByRole('button').map(text)).toEqual(['You Member Square'])
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('makes someone an admin after asking', async () => {
  const sent = mockPatch(`${memberUrl}/role`, { ...kofi, role: 'ADMIN' })
  await openApp(people)
  await press(/^Kofi Mensah/)
  await press('Make admin')
  expect(sent).toEqual([])
  mockGet(url, {
    ...group,
    activeMembers: [ama, { ...kofi, role: 'ADMIN' }, esi],
  })
  await confirm('Make admin')
  expect(await screen.findByText('Kofi is an admin now')).toBeInTheDocument()
  expect(
    await screen.findByRole('button', { name: /^Kofi Mensah Admin/ }),
  ).toBeInTheDocument()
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
  mockGet('/api/v1/account/to-do', toDo)
  const sent = mockPost(`${requestUrl}/approve`, wantsToJoin)
  await openApp(people)
  expect(
    await screen.findByRole('link', { name: /1 person wants to join/ }),
  ).toHaveAttribute('href', people)
  expect(await screen.findByText('Jude Addo wants to join')).toBeInTheDocument()
  await screen.findByRole('button', { name: 'Let Jude in' })
  mockGet(`${url}/join-requests`, [])
  mockGet('/api/v1/account/to-do', [])
  await press('Let Jude in')
  const outcome = await screen.findByText('Jude Addo is in')
  expect(outcome.closest('[role=status]')).toHaveFocus()
  await waitFor(() =>
    expect(screen.queryByText('Jude Addo wants to join')).toBeNull(),
  )
  await waitFor(() =>
    expect(screen.queryByRole('link', { name: /wants to join/ })).toBeNull(),
  )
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

it.each([errors.approvalGroupFull, errors.memberGroupLimit])(
  'keeps the request when there is no room: $code',
  async (error) => {
    mockGet(`${url}/join-requests`, [wantsToJoin])
    mockPost(`${requestUrl}/approve`, error)
    await openApp(people)
    await press('Let Jude in')
    expect(await screen.findByRole('alert')).toHaveTextContent(error.message)
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Let Jude in' })).toBeEnabled(),
    )
    expect(screen.getByText('Jude Addo wants to join')).toBeInTheDocument()
  },
)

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

const phoneUrl = `${url}/members/me/phone-number` as const
const withPhone = { ...account, phoneNumber: '+233245550134' }
const showing = (shown: boolean) => ({
  ...group,
  members: [{ ...ama, phoneNumberShown: shown }, kofi, esi, yaw],
})
const kofiShows = [ama, { ...kofi, phoneNumber: '+233205550178' }, esi]
const openOwn = async () => {
  await openApp(people, () => mockGet('/api/v1/account', withPhone))
  await press(/^You /)
  return screen.findByRole('checkbox', {
    name: 'Show my phone number in this group',
  })
}

it('shows the own number in the group, and hides it again', async () => {
  mockGet(url, showing(false))
  const sent = mockPutAction(phoneUrl, 'done')
  const box = await openOwn()
  expect(box).not.toBeChecked()
  expect(box).toHaveAccessibleDescription(
    '+233 24 555 0134. Kofi and Esi could then call you or message you on WhatsApp.',
  )
  mockGet(url, showing(true))
  await userEvent.click(box)
  expect(box).toBeChecked()
  await waitFor(() =>
    expect(box).toHaveAccessibleDescription(
      '+233 24 555 0134. Kofi and Esi can call you or message you on WhatsApp.',
    ),
  )
  await waitFor(() => expect(sent).toHaveLength(1))
  mockGet(url, showing(false))
  await waitFor(async () => {
    if (sent.length < 2) await userEvent.click(box)
    expect(sent).toHaveLength(2)
  })
  expect(sent.map(({ path, body }) => [path, body])).toEqual([
    [`/api/v1/groups/${group.id}/members/me/phone-number`, { shown: true }],
    [`/api/v1/groups/${group.id}/members/me/phone-number`, { shown: false }],
  ])
  await waitFor(() => expect(box).not.toBeChecked())
})

it('puts the choice back when it can’t be saved', async () => {
  mockGet(url, showing(false))
  mockPutAction(phoneUrl, 'no connection')
  const box = await openOwn()
  await userEvent.click(box)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t reach FairShare.',
  )
  expect(box).not.toBeChecked()
})

it('leads to the profile once the number is gone from the account', async () => {
  mockGet(url, showing(false))
  mockPutAction(phoneUrl, errors.phoneNumberRequired)
  const box = await openOwn()
  mockGet('/api/v1/account', account)
  await userEvent.click(box)
  expect(
    await screen.findByRole('link', { name: /^Add a phone number/ }),
  ).toHaveAttribute('href', '/account/profile')
  expect(screen.queryByRole('checkbox', { name: /^Show my/ })).toBeNull()
})

it('counts who will see it in a larger group', async () => {
  mockGet(url, {
    ...showing(true),
    activeMembers: [
      ...group.activeMembers,
      ...Array.from({ length: 5 }, (_, i) => ({
        ...esi,
        userId: `more-${i}`,
        displayName: `Person ${i}`,
      })),
    ],
  })
  expect(await openOwn()).toHaveAccessibleDescription(
    '+233 24 555 0134. The other 7 members can call you or message you on WhatsApp.',
  )
})

it('has a link to the profile in place of the switch without a number', async () => {
  await openApp(people)
  await press(/^You /)
  expect(
    screen.getByRole('link', {
      name: 'Add a phone number to show it in this group',
    }),
  ).toHaveAttribute('href', '/account/profile')
})

it('lets any member call and message someone who shows their number', async () => {
  mockGet(url, { ...asMember, members: kofiShows })
  mockGetError(`${url}/join-requests`, errors.accessDenied)
  mockGetError(`${url}/invites`, errors.accessDenied)
  await openApp(people)
  await press(/^Kofi Mensah/)
  expect(screen.getByText('+233 20 555 0178')).toBeVisible()
  const chat = screen.getByRole('link', { name: /^Message on WhatsApp/ })
  expect(chat).toHaveAttribute('href', 'https://wa.me/233205550178')
  expect(chat).toHaveAttribute('target', '_blank')
  expect(chat).toHaveAttribute('rel', 'noopener noreferrer')
  expect(screen.getByRole('link', { name: 'Call' })).toHaveAttribute(
    'href',
    'tel:+233205550178',
  )
  expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull()
  // Esi shows nothing, so there is nothing to open.
  expect(screen.queryByRole('button', { name: /^Esi/ })).toBeNull()
})

it('has the number above what an admin can do, and nothing without one', async () => {
  mockGet(url, { ...group, members: kofiShows })
  await openApp(people)
  await press(/^Kofi Mensah/)
  const call = await screen.findByRole('link', { name: 'Call' })
  const admin = screen.getByRole('button', { name: 'Make admin' })
  expect(call.compareDocumentPosition(admin)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  )
  await press(/^Esi Boateng/)
  expect(screen.getByRole('button', { name: 'Make admin' })).toBeVisible()
  expect(screen.queryByRole('link', { name: 'Call' })).toBeNull()
  expect(screen.getByRole('main')).not.toHaveTextContent(/phone|number/i)
})

it('says who there is room for when near the limit', async () => {
  mockGet(url, { ...group, memberLimit: 5 })
  await openApp(people)
  expect(
    await screen.findByRole('region', { name: '3 of 5 people' }),
  ).toBeInTheDocument()
  expect(await screen.findByText('Room for 2 more')).toBeInTheDocument()
})

it.each([3, 2])('lets nobody into a full group, limit %i', async (limit) => {
  mockGet(url, { ...group, memberLimit: limit })
  mockGet(`${url}/join-requests`, [wantsToJoin])
  await openApp(people)
  const letIn = await screen.findByRole('button', { name: 'Let Jude in' })
  expect(letIn).toBeDisabled()
  expect(letIn).toHaveAccessibleDescription(
    'The group is full. Remove someone to let Jude in.',
  )
  expect(screen.getByRole('button', { name: 'Decline' })).toBeEnabled()
  const invite = within(
    await screen.findByRole('region', { name: 'Invite people' }),
  )
  expect(invite.getByText('This group is full')).toBeInTheDocument()
  expect(
    invite.getByText(new RegExp(`up to ${limit} people`)),
  ).toBeInTheDocument()
  expect(invite.queryByRole('button')).toBeNull()
  expect(invite.queryByRole('link')).toBeNull()
  expect(
    invite.getByRole('checkbox', { name: /Approve people/ }),
  ).toBeInTheDocument()
})
