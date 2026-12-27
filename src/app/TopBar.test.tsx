import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import { shapeOf } from '@/account/shapes'
import { userManager } from '@/auth/session'
import { account, group, groups, pageOf } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const home = `/groups/${group.id}`

beforeEach(() => {
  mockGroup()
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/currencies/supported', [])
})

const crumbs = () => screen.findByRole('navigation', { name: 'You are here' })
// One in the trail, and one in the bar for phones, which have no trail.
const arrows = () => screen.queryAllByRole('link', { name: /^Back to/ })

it('has nothing above the home page', async () => {
  await openApp('/')
  expect(
    await screen.findByRole('link', { name: 'FairShare, home' }),
  ).toBeInTheDocument()
  expect(screen.queryByRole('navigation', { name: 'You are here' })).toBeNull()
  expect(arrows()).toEqual([])
})

it.each([
  [home, 'Home/Flat 4B', '/'],
  [`${home}/balances`, 'Home/Flat 4B', '/'],
  [`${home}/expenses/1`, 'Home/Flat 4B/Groceries', home],
  [`${home}/settlements/1`, 'Home/Flat 4B/Settlement', `${home}/balances`],
  [`${home}/recurring-expenses/1`, 'Home/Flat 4B/Recurring expense', home],
  [`${home}/people`, 'Home/Flat 4B', '/'],
  [`${home}/activity`, 'Home/Flat 4B/Activity', `${home}/settings`],
  ['/account', 'Home/Account', '/'],
  ['/notifications', 'Home/Notifications', '/'],
])('says where %s is, and goes up one from it', async (path, text, up) => {
  await openApp(path)
  await waitFor(async () => expect(await crumbs()).toHaveTextContent(text))
  expect(arrows().map((link) => link.getAttribute('href'))).toEqual([up, up])
  const trail = within(await crumbs())
  expect(trail.getByText(text.split('/').at(-1)!)).toHaveAttribute(
    'aria-current',
    'page',
  )
})

it('names the page the arrow leads to', async () => {
  const router = await openApp(`${home}/settlements/1`)
  await waitFor(() =>
    expect(
      screen.getAllByRole('link', { name: 'Back to Balances' }),
    ).toHaveLength(2),
  )
  await router.navigate(`${home}/expenses/1`)
  await waitFor(() =>
    expect(
      screen.getAllByRole('link', { name: 'Back to Flat 4B' }),
    ).toHaveLength(2),
  )
})

it('has no tabs for a group the person is not in', async () => {
  mockGetError('/api/v1/groups/{groupId}', errors.accessDenied)
  await openApp(home)
  await screen.findByRole('heading', { name: 'You’re not in this group' })
  expect(await crumbs()).toHaveTextContent('Home/A group')
  expect(screen.queryByRole('link', { name: 'Balances' })).toBeNull()
})

it.each([
  ['/groups/new', 'New group', '/'],
  ['/join/abc', 'Join a group', '/'],
  [`${home}/expenses/new`, 'Add to Flat 4B', home],
  [`${home}/expenses/1/edit`, 'Edit Groceries', `${home}/expenses/1`],
  [`${home}/settle`, 'Settle up', `${home}/balances`],
  [`${home}/recurring-expenses/new`, 'New recurring expense', home],
  [
    `${home}/recurring-expenses/1/edit`,
    'Edit recurring expense',
    `${home}/recurring-expenses/1`,
  ],
])('offers only Cancel during the task at %s', async (path, text, up) => {
  const router = await openApp(path)
  const bar = await screen.findByRole('banner')
  await waitFor(() => expect(bar).toHaveTextContent(`${text}Cancel`))
  expect(screen.queryByRole('link', { name: 'Notifications' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull()

  // Opened directly, so there is nothing to go back to.
  await userEvent.click(screen.getByRole('link', { name: 'Cancel' }))
  expect(router.state.location.pathname).toBe(up)
})

it('cancels back to where the person came from', async () => {
  const router = await openApp(`${home}/balances`)
  await userEvent.click(
    await screen.findByRole('link', { name: 'Add expense' }),
  )
  await userEvent.click(await screen.findByRole('link', { name: 'Cancel' }))
  await waitFor(() =>
    expect(router.state.location.pathname).toBe(`${home}/balances`),
  )
})

it('shows the person’s usual shape', async () => {
  await openApp('/')
  const link = await screen.findByRole('link', { name: /Ama Owusu/ })
  expect(link.querySelector('path')).toHaveAttribute(
    'd',
    shapeOf(account.id).path,
  )
})

it('signs out from the header', async () => {
  const signOut = vi.spyOn(userManager, 'signoutRedirect').mockResolvedValue()
  await openApp('/')
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
  expect(signOut).toHaveBeenCalledOnce()
  signOut.mockRestore()
})
