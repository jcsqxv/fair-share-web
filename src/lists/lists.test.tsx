import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import {
  ama,
  balancesOf,
  debt,
  esi,
  flatTotals,
  group,
  groups,
  kofi,
  notification,
  pageOf,
  settlement,
  wantsToJoin,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'
import { OptionButtons } from './OptionButtons'

const home = `/groups/${group.id}`
const listed = () =>
  screen
    .getAllByRole('listitem')
    .map((item) => item.textContent.replace(/\s+/g, ' ').trim())
const type = async (label: string, text: string) =>
  userEvent.type(await screen.findByRole('searchbox', { name: label }), text)
const openFilters = async () =>
  userEvent.click(await screen.findByRole('button', { name: /^Filter/ }))
const choose = (label: string, name: string) =>
  userEvent.click(
    within(screen.getByRole('group', { name: label })).getByRole('button', {
      name,
    }),
  )

beforeEach(() => {
  mockGroup()
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
})

it('makes a list with a search of its own from more than six options', async () => {
  const onChange = vi.fn()
  const options = [
    { value: '', label: 'Anyone' },
    ...Array.from({ length: 6 }, (_, i) => ({
      value: `${i}`,
      label: `Person ${i}`,
    })),
  ]
  render(
    <OptionButtons
      label="Paid by"
      options={options}
      value=""
      onChange={onChange}
    />,
  )
  const opener = screen.getByRole('button', { name: 'Paid by: Anyone' })
  await userEvent.click(opener)
  const search = screen.getByRole('searchbox')
  expect(search).toHaveFocus()
  await userEvent.type(search, 'nobody')
  expect(await screen.findByText('Nothing by that name.')).toBeVisible()
  await userEvent.clear(search)
  await userEvent.type(search, '4')
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Person 3' })).toBeNull(),
  )
  await userEvent.click(screen.getByRole('button', { name: 'Person 4' }))
  expect(onChange).toHaveBeenCalledExactlyOnceWith('4')
  expect(screen.queryByRole('searchbox')).toBeNull()
  expect(opener).toHaveFocus()

  await userEvent.click(opener)
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('searchbox')).toBeNull()
  expect(opener).toHaveFocus()
})

/** What was asked for, without the pages. */
const askedOf = (url: URL) => {
  const { searchParams } = url
  searchParams.delete('page')
  searchParams.delete('size')
  return decodeURIComponent(searchParams.toString())
}

it('searches and filters payments', async () => {
  const asked: string[] = []
  mockGet('/api/v1/groups/{groupId}/settlements', (url) => {
    // Without the ones the balances above ask for.
    if (url.searchParams.get('size') === '10') asked.push(askedOf(url))
    return pageOf([settlement])
  })
  await openApp(`${home}/balances`)
  await openFilters()
  await choose('Show', 'Didn’t arrive')
  await screen.findByRole('button', { name: 'Kofi Mensah' })
  await choose('Person', 'Kofi Mensah')
  await choose('Order', 'Largest')
  await type('Search people or notes', 'momo')
  await waitFor(() =>
    expect(asked.at(-1)).toBe(
      `q=momo&status=DISPUTED&userId=${kofi.userId}&sort=amount,desc`,
    ),
  )
  expect(await screen.findByText('1 payment matches')).toHaveRole('status')
})

it('says when no payment matches, with a way back', async () => {
  mockGet('/api/v1/groups/{groupId}/settlements', ({ searchParams }) =>
    pageOf(searchParams.has('q') ? [] : [settlement]),
  )
  await openApp(`${home}/balances?q=nothing`)
  expect(
    await screen.findByText('No payments match “nothing”'),
  ).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(
    await screen.findByRole('link', { name: /Kofi says they paid you/ }),
  ).toBeVisible()
})

it('filters notifications, and keeps that while opening one', async () => {
  const asked: string[] = []
  const one = notification('MEMBER_JOINED', 'Esi joined Flat 4B', {
    read: true,
  })
  mockGet('/api/v1/notifications', (url) => {
    asked.push(askedOf(url))
    return pageOf([one])
  })
  const router = await openApp('/notifications')
  // They have no other order.
  expect(await screen.findByRole('button', { name: 'Filter' })).toBeVisible()
  await openFilters()
  await userEvent.click(screen.getByRole('button', { name: 'Show read' }))
  await screen.findByRole('button', { name: 'Flat 4B' })
  await choose('Group', 'Flat 4B')
  await waitFor(() => expect(asked.at(-1)).toBe(`groupId=${group.id}`))
  // Without the read ones again, the search still looks in them.
  await userEvent.click(screen.getByRole('button', { name: 'Hide read' }))
  await waitFor(() =>
    expect(asked.at(-1)).toBe(`read=false&groupId=${group.id}`),
  )
  await type('Search notifications', 'esi')
  await waitFor(() => expect(asked.at(-1)).toBe(`q=esi&groupId=${group.id}`))
  await userEvent.click(screen.getByRole('link', { name: /^Esi joined/ }))
  expect(router.state.location.pathname).toBe(`/notifications/${one.id}`)
  expect(router.state.location.search).toContain(`group=${group.id}`)
  expect(
    screen.getByRole('searchbox', { name: 'Search notifications' }),
  ).toHaveValue('esi')
})

const many = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    ...groups[0]!,
    id: `group-${i}`,
    name: `Group ${i}`,
    yourBalance: i === 0 ? 5000 : i === 1 ? -5000 : 0,
  }))

it('has no search on Home for a few groups', async () => {
  mockGet('/api/v1/groups', pageOf(many(7), 0, 100))
  await openApp('/?q=nothing&show=owed')
  expect(await screen.findByRole('link', { name: /^Group 6/ })).toBeVisible()
  expect(screen.queryByRole('searchbox')).toBeNull()
})

it('searches and filters groups from eight on', async () => {
  mockGet('/api/v1/groups', ({ searchParams }) =>
    pageOf(
      searchParams.get('q') === 'kofi' ? many(3) : many(8).toReversed(),
      0,
      100,
    ),
  )
  await openApp('/')
  await type('Search groups or people', 'kofi')
  expect(await screen.findByText('3 groups match')).toHaveRole('status')
  await openFilters()
  await choose('Show', 'You owe')
  expect(await screen.findByText('1 group matches')).toBeVisible()
  expect(screen.getByRole('link', { name: /^Group 1/ })).toBeVisible()
  expect(screen.queryByRole('link', { name: /^Group 0/ })).toBeNull()

  await userEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  await screen.findByRole('link', { name: /^Group 7/ })
  await choose('Order', 'Name')
  await waitFor(() =>
    expect(listed().filter((text) => /^Group [2-7]/.test(text))[0]).toMatch(
      /^Group 2/,
    ),
  )
})

it('keeps the groups when a search for them fails', async () => {
  mockGet('/api/v1/groups', pageOf(many(8), 0, 100))
  await openApp('/')
  await screen.findByRole('link', { name: /^Group 7/ })
  mockGetError('/api/v1/groups', errors.rateLimited)
  await type('Search groups or people', 'x')
  expect(await screen.findByRole('alert')).toHaveTextContent(/from before/)
  expect(screen.getByRole('link', { name: /^Group 7/ })).toBeVisible()
})

const crowd = Array.from({ length: 5 }, (_, i) => ({
  ...esi,
  userId: `more-${i}`,
  displayName: `Person ${i}`,
}))

it('searches, filters and sorts members from eight on', async () => {
  mockGet('/api/v1/groups/{groupId}', {
    ...group,
    activeMembers: [...crowd, kofi, esi, ama],
  })
  mockGet(
    '/api/v1/groups/{groupId}/balances',
    balancesOf([debt(kofi, ama, 9000), debt(esi, ama, 5000)]),
  )
  await openApp(`${home}/people`)
  const members = within(
    await screen.findByRole('region', { name: '8 members' }),
  )
  const names = () =>
    members
      .getAllByRole('listitem')
      .map((item) => /^(You|Person \d|Kofi|Esi)/.exec(item.textContent)?.[0])
  await members.findByText('140.00')
  expect(names().slice(0, 3)).toEqual(['You', 'Esi', 'Kofi'])
  await openFilters()
  await choose('Show', 'Owes')
  await choose('Order', 'Owes most')
  await waitFor(() => expect(names()).toEqual(['Kofi', 'Esi']))
  await type('Search members', 'boat')
  await waitFor(() => expect(names()).toEqual(['Esi']))
  expect(members.getByText('1 member matches')).toHaveRole('status')
})

it('searches the people asking to join from eight on', async () => {
  mockGet(
    '/api/v1/groups/{groupId}/join-requests',
    crowd.concat(crowd).map((_, i) => ({
      ...wantsToJoin,
      id: `request-${i}`,
      user: { id: `asks-${i}`, displayName: `Asking ${i}` },
    })),
  )
  await openApp(`${home}/people`)
  await type('Search who wants to join', '7')
  expect(await screen.findByText('1 person matches')).toBeVisible()
  expect(screen.getByText('Asking 7 wants to join')).toBeVisible()
  expect(screen.queryByText('Asking 1 wants to join')).toBeNull()
})

it('searches where everyone stands from eight on', async () => {
  mockGet('/api/v1/groups/{groupId}/balances/totals', {
    ...flatTotals,
    members: [...crowd, ama, kofi, esi].map((one) => ({
      ...flatTotals.members[0]!,
      userId: one.userId,
      displayName: one.displayName,
    })),
  })
  await openApp(`${home}/balances/worked-out`)
  await type('Search members', 'person')
  expect(await screen.findByText('5 members match')).toBeVisible()
})
