import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'

import {
  account,
  flatBalances,
  group,
  groups,
  joinRequest,
  kofi,
  pageOf,
} from '@/test/data'
import { queryClient } from '@/app/queryClient'
import { mockGet, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'
import { server } from '@/test/server'
import type { SeenName } from './useSeen'

const accountUrl = '/api/v1/account'
const g = `/groups/${group.id}`
const everything = account.seen as SeenName[]
const allBut = (...names: SeenName[]) =>
  everything.filter((name) => !names.includes(name))

/** Opens the app for someone who has seen only these. */
const openAs = (seen: readonly SeenName[], path: string) =>
  openApp(path, () => mockGet(accountUrl, { ...account, seen: [...seen] }))

/** What was marked as seen, in order. */
let marked: string[]
let isSaved: boolean

beforeEach(() => {
  marked = []
  isSaved = true
  server.use(
    http.put('http://api.test/api/v1/account/seen/:name', ({ params }) => {
      marked.push(String(params.name))
      return isSaved
        ? new HttpResponse(null, { status: 204 })
        : HttpResponse.error()
    }),
  )
  mockGroup()
  mockGet('/api/v1/groups', pageOf([]))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
})

const step = (count: number) =>
  screen.findByRole('heading', { level: 1, name: new RegExp(`^${count} of 4`) })
const firstGroup = () =>
  screen.findByRole('heading', { name: 'Make your first group' })
const press = async (role: 'button' | 'link', name: string | RegExp) =>
  userEvent.click(await screen.findByRole(role, { name }))
const line = () => screen.queryByText(/^New here\?/)
const gotIt = () => screen.queryByRole('button', { name: 'Got it' })

describe('the tour', () => {
  it('opens on Home for someone new without a group', async () => {
    const router = await openAs([], '/')
    const heading = await step(1)
    // A moment after it is there.
    await waitFor(() => expect(heading).toHaveFocus())
    await waitFor(() =>
      expect(document.title).toBe(
        'One group for each thing you share, 1 of 4 - FairShare',
      ),
    )
    expect(router.state.location.pathname).toBe('/tour')
    await waitFor(() => expect(marked).toEqual(['tour']))
  })

  it('goes through its steps, then leaves the choice to Home', async () => {
    const router = await openAs([], '/')
    await step(1)
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
    for (const next of [2, 3, 4]) {
      await press('link', 'Next')
      const heading = await step(next)
      await waitFor(() => expect(heading).toHaveFocus())
    }
    expect(screen.getByRole('link', { name: 'Close' })).toBeInTheDocument()
    await press('link', 'Done')
    expect(await firstGroup()).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'New group' })).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Join a group' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })

  it('leaves the pictures out for screen readers', async () => {
    await openAs(everything, '/tour/3')
    await step(3)
    expect(screen.getByText('Kofi owes you').closest('[aria-hidden]')).not.toBe(
      null,
    )
  })

  it('goes back a step at a time, then out to Home', async () => {
    const router = await openAs([], '/')
    await step(1)
    await press('link', 'Next')
    await step(2)
    await press('link', 'Next')
    await step(3)
    await press('button', 'Back')
    await step(2)
    await act(() => router.navigate(-1))
    await step(1)
    await act(() => router.navigate(-1))
    expect(await firstGroup()).toBeInTheDocument()
  })

  it('can be skipped, and then stays away', async () => {
    const router = await openAs([], '/')
    await step(1)
    await press('link', 'Next')
    await step(2)
    await press('link', 'Skip')
    expect(await firstGroup()).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
    expect(marked).toEqual(['tour'])
  })

  it('stays away in this tab when saving that fails', async () => {
    isSaved = false
    await openAs([], '/')
    await step(1)
    await press('link', 'Skip')
    await firstGroup()
    // The API still says it wasn't seen.
    await act(() => queryClient.refetchQueries({ queryKey: ['account'] }))
    expect(screen.queryByRole('alert')).toBeNull()
    await press('link', 'New group')
    await screen.findByLabelText('Group name')
    await press('link', 'Cancel')
    expect(await firstGroup()).toBeInTheDocument()
    expect(marked).toEqual(['tour'])
  })

  it('doesn’t open for someone who saw it elsewhere', async () => {
    await openAs(['tour'], '/')
    expect(await firstGroup()).toBeInTheDocument()
  })

  it('doesn’t open for someone with a group', async () => {
    mockGet('/api/v1/groups', pageOf(groups))
    await openAs([], '/')
    expect(
      await screen.findByRole('heading', { name: 'Your groups' }),
    ).toBeInTheDocument()
  })

  it('doesn’t open for someone who asked to join a group', async () => {
    mockGet('/api/v1/account/join-requests', [joinRequest])
    await openAs([], '/')
    expect(await firstGroup()).toBeInTheDocument()
    expect(marked).toEqual([])
  })

  it('ends with Done for someone with a group, where they came from', async () => {
    mockGet('/api/v1/groups', pageOf(groups))
    const router = await openAs(everything, '/account')
    await press('link', /^How FairShare works/)
    await step(1)
    for (const next of [2, 3, 4]) {
      await press('link', 'Next')
      await step(next)
    }
    await press('link', 'Done')
    expect(
      await screen.findByRole('heading', { name: 'Your account' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/account')
    expect(marked).toEqual([])
  })

  it('starts at the first step for one that isn’t there', async () => {
    const router = await openAs(everything, '/tour/9')
    await step(1)
    expect(router.state.location.pathname).toBe('/tour')
  })
})

describe('without the list of what was seen', () => {
  const openOld = (path: string) => {
    const { seen: _, ...old } = account
    return openApp(path, () => {
      server.use(
        http.get(`http://api.test${accountUrl}`, () => HttpResponse.json(old)),
      )
    })
  }

  it('shows no tour', async () => {
    await openOld('/')
    expect(await firstGroup()).toBeInTheDocument()
  })

  it('shows no hint', async () => {
    await openOld(`${g}/expenses/new`)
    await screen.findByRole('button', { name: /^Recurring/ })
    expect(gotIt()).toBeNull()
  })
})

describe('in a group that someone else made', () => {
  beforeEach(() =>
    mockGet('/api/v1/groups/{groupId}', {
      ...group,
      createdBy: { id: kofi.userId, displayName: kofi.displayName },
    }),
  )

  /** Joins with a link, so that the account is there before the group. */
  async function join() {
    mockGet('/api/v1/invites/{code}', {
      groupName: group.name,
      memberCount: 3,
      approvalRequired: false,
      groupFull: false,
      groupId: null,
    })
    mockPost('/api/v1/groups/join', group)
    const router = await openAs([], '/join/aB3_x-9')
    expect(
      await screen.findByRole('heading', { name: group.name }),
    ).toBeInTheDocument()
    await press('button', 'Join')
    await screen.findByText(/^New here\?/)
    return router
  }

  it('offers the tour, and goes back to the group after it', async () => {
    const router = await join()
    await press('link', 'Show me')
    await step(1)
    await press('link', 'Skip')
    await screen.findByRole('navigation', { name: group.name })
    expect(router.state.location.pathname).toBe(g)
    expect(line()).toBeNull()
  })

  it('takes the offer away with Not now', async () => {
    await join()
    await press('button', 'Not now')
    expect(line()).toBeNull()
    expect(screen.getByRole('main')).toHaveFocus()
    await waitFor(() => expect(marked).toEqual(['tour']))
  })

  it('keeps the hints until the offer is answered', async () => {
    mockGet('/api/v1/groups/{groupId}/balances', flatBalances)
    await join()
    await press('link', /^Balances/)
    await screen.findByRole('link', { name: 'See how this was worked out' })
    expect(line()).toBeInTheDocument()
    expect(gotIt()).toBeNull()
  })
})

it('makes no such offer to who made the group', async () => {
  const router = await openAs([], '/account')
  // So that the account is there before the group.
  await screen.findByText(account.email)
  await act(() => router.navigate(g))
  await screen.findAllByRole('link', { name: 'Add expense' })
  expect(line()).toBeNull()
})

describe('the hints on a new expense', () => {
  const open = (...seen: SeenName[]) => openAs(seen, `${g}/expenses/new`)
  const row = (name: string) =>
    screen.findByRole('button', { name: new RegExp(`^${name}`) })

  it('come one at a time, and Photos on the next visit', async () => {
    const router = await open('tour')
    expect(await screen.findByText(/^Rent or internet\?/)).toBeInTheDocument()
    await press('button', 'Got it')
    expect(gotIt()).toBeNull()
    expect(await row('Recurring')).toHaveFocus()
    await act(() => router.navigate(`${g}/people`))
    await screen.findByRole('heading', { name: 'People' })
    await act(() => router.navigate(`${g}/expenses/new`))
    expect(await screen.findByText(/^Add the receipt/)).toBeInTheDocument()
    expect(screen.queryByText(/^Rent or internet\?/)).toBeNull()
    expect(marked).toEqual(['hint-recurring'])
  })

  it('go away when their row is opened', async () => {
    await open('tour')
    await screen.findByText(/^Rent or internet\?/)
    await userEvent.click(await row('Recurring'))
    expect(gotIt()).toBeNull()
    await waitFor(() => expect(marked).toEqual(['hint-recurring']))
  })

  it('aren’t needed for a row that was used already', async () => {
    await open('tour')
    await userEvent.click(await row('Photos'))
    expect(screen.getByText(/^Rent or internet\?/)).toBeInTheDocument()
    await waitFor(() => expect(marked).toEqual(['hint-photos']))
  })
})

describe('the hint about how it was worked out', () => {
  beforeEach(() => mockGet('/api/v1/groups/{groupId}/balances', flatBalances))

  it('goes away with Got it', async () => {
    await openAs(allBut('hint-worked-out'), `${g}/balances`)
    expect(
      await screen.findByText(/^Not sure about an amount\?/),
    ).toBeInTheDocument()
    await press('button', 'Got it')
    expect(gotIt()).toBeNull()
    expect(
      screen.getByRole('link', { name: 'See how this was worked out' }),
    ).toHaveFocus()
    await waitFor(() => expect(marked).toEqual(['hint-worked-out']))
  })

  it('goes away once that page was opened', async () => {
    await openAs(allBut('hint-worked-out'), `${g}/balances/worked-out`)
    await screen.findByRole('heading', { name: 'How it was worked out' })
    await waitFor(() => expect(marked).toEqual(['hint-worked-out']))
  })
})

describe('the hint about approving people', () => {
  const open = () => openAs(allBut('hint-approve-people'), `${g}/people`)
  const box = () =>
    screen.findByRole('checkbox', { name: 'Approve people before they join' })
  const approves = (joinApprovalRequired: boolean) =>
    mockGet('/api/v1/groups/{groupId}', { ...group, joinApprovalRequired })

  it('shows to an admin who approves people', async () => {
    approves(true)
    await open()
    expect(await screen.findByText(/^Turn this off/)).toBeInTheDocument()
    await press('button', 'Got it')
    expect(gotIt()).toBeNull()
    expect(await box()).toHaveFocus()
  })

  it('waits while that is off, as it is about turning it off', async () => {
    approves(false)
    await open()
    await box()
    expect(gotIt()).toBeNull()
    expect(marked).toEqual([])
  })

  it('doesn’t show to a member', async () => {
    mockGet('/api/v1/groups/{groupId}', {
      ...group,
      joinApprovalRequired: true,
      activeMembers: group.activeMembers.map((one) =>
        one.userId === account.id ? { ...one, role: 'MEMBER' as const } : one,
      ),
    })
    await open()
    const invite = await screen.findByRole('region', { name: 'Invite people' })
    expect(within(invite).getByText(/^Only admins/)).toBeInTheDocument()
    expect(gotIt()).toBeNull()
  })
})
