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
const arrow = () => screen.queryByRole('link', { name: /^Back to/ })

it('has nothing above the home page', async () => {
  await openApp('/')
  expect(await crumbs()).toHaveTextContent('Your groups')
  expect(arrow()).not.toBeInTheDocument()
})

it.each([
  [home, 'Your groups/Flat 4B', '/'],
  [`${home}/balances`, 'Your groups/Flat 4B', '/'],
  [`${home}/expenses/1`, 'Your groups/Flat 4B/Groceries', home],
  [
    `${home}/settlements/1`,
    'Your groups/Flat 4B/Settlement',
    `${home}/settlements`,
  ],
  [
    `${home}/recurring-expenses/1`,
    'Your groups/Flat 4B/Recurring expense',
    `${home}/recurring-expenses`,
  ],
  [
    `${home}/join-requests`,
    'Your groups/Flat 4B/Join requests',
    `${home}/members`,
  ],
  ['/account', 'Your groups/Account', '/'],
  ['/notifications', 'Your groups/Notifications', '/'],
])('says where %s is, and goes up one from it', async (path, text, up) => {
  await openApp(path)
  await waitFor(async () => expect(await crumbs()).toHaveTextContent(text))
  expect(arrow()).toHaveAttribute('href', up)
})

it('names the page the arrow leads to', async () => {
  const router = await openApp(`${home}/settlements/1`)
  await waitFor(() =>
    expect(arrow()).toHaveAccessibleName('Back to Settlements'),
  )
  await router.navigate(`${home}/expenses/1`)
  await waitFor(() => expect(arrow()).toHaveAccessibleName('Back to Flat 4B'))
})

it('keeps the tab marked on a page inside it', async () => {
  await openApp(`${home}/settlements/1`)
  const tabs = await screen.findByRole('navigation', { name: 'Flat 4B' })
  expect(
    within(tabs)
      .getAllByRole('link')
      .filter((link) => link.hasAttribute('aria-current'))
      .map((link) => link.textContent),
  ).toEqual(['Settlements'])
})

it('brings a tab off the edge of a phone into view', async () => {
  const shown: unknown[] = []
  const scroll = vi
    .spyOn(Element.prototype, 'scrollIntoView')
    .mockImplementation(function (this: Element) {
      shown.push(this.textContent)
    })
  await openApp(`${home}/settings`)
  await waitFor(() => expect(shown).toContain('Settings'))

  shown.length = 0
  screen.getByRole('link', { name: 'Members' }).focus()
  expect(shown).toEqual(['Members'])
  scroll.mockRestore()
})

it('has no tabs for a group the person is not in', async () => {
  mockGetError('/api/v1/groups/{groupId}', errors.accessDenied)
  await openApp(home)
  await screen.findByRole('heading', { name: 'You’re not in this group' })
  expect(await crumbs()).toHaveTextContent('Your groups/A group')
  expect(screen.queryByRole('link', { name: 'Balances' })).toBeNull()
})

it.each([
  ['/groups/new', 'Your groups/New group', '/'],
  ['/join/abc', 'Your groups/Join a group', '/'],
  [`${home}/expenses/new`, 'Flat 4B/Add an expense', home],
  [`${home}/expenses/1/edit`, 'Groceries/Edit expense', `${home}/expenses/1`],
  [`${home}/settle`, 'Flat 4B/Settle up', `${home}/balances`],
  [
    `${home}/recurring-expenses/new`,
    'Flat 4B/New recurring expense',
    `${home}/recurring-expenses`,
  ],
  [
    `${home}/recurring-expenses/1/edit`,
    'Flat 4B/Edit recurring expense',
    `${home}/recurring-expenses/1`,
  ],
])('offers only Cancel during the task at %s', async (path, text, up) => {
  const router = await openApp(path)
  await waitFor(async () => expect(await crumbs()).toHaveTextContent(text))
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
