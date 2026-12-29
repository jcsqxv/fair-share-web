import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'

import { shapeOf } from '@/account/shapes'
import { account, group, groups, pageOf } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'
import { server } from '@/test/server'

const home = `/groups/${group.id}`

beforeEach(() => {
  mockGroup()
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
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
  [`${home}/settlements/1`, 'Home/Flat 4B/Kofi’s payment', `${home}/balances`],
  [`${home}/recurring-expenses/1`, 'Home/Flat 4B/Rent', home],
  [`${home}/people`, 'Home/Flat 4B', '/'],
  [`${home}/activity`, 'Home/Flat 4B/Activity', `${home}/settings`],
  ['/account', 'Home/Your account', '/'],
  ['/account/emails', 'Home/Your account', '/'],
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

it.each([
  [`${home}/settlements/1`, 'Back to Balances'],
  [`${home}/expenses/1`, 'Back to Flat 4B'],
])('on %s, names the page the arrow leads to', async (path, name) => {
  await openApp(path)
  await waitFor(() =>
    expect(screen.getAllByRole('link', { name })).toHaveLength(2),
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
  [
    `${home}/recurring-expenses/1/edit`,
    'Edit Rent',
    `${home}/recurring-expenses/1`,
  ],
])('offers only Cancel during the task at %s', async (path, text, up) => {
  const router = await openApp(path)
  const bar = await screen.findByRole('banner')
  await waitFor(() => expect(bar).toHaveTextContent(`${text}Cancel`))
  expect(screen.queryByRole('button', { name: 'Notifications' })).toBeNull()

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
  const button = await screen.findByRole('button', { name: /Ama Owusu/ })
  expect(button.querySelector('path')).toHaveAttribute(
    'd',
    shapeOf(account.id).path,
  )
})

it('says whose account it is, by first name where it shows', async () => {
  await openApp('/')
  const button = await screen.findByRole('button', {
    name: 'Ama Owusu, your account',
  })
  expect(button).toHaveTextContent(/^Ama$/)
  expect(button).toHaveAttribute('data-tip', 'Ama Owusu, your account')
})

const bell = () => screen.findByRole('button', { name: /^Notifications/ })

it.each([
  ['a short name', 'Son', 'Son'],
  [
    'a long name',
    'Bartholomewalexanderchristophe Owusu',
    'Bartholomewalexanderchristophe',
  ],
])('shows %s as wide as it is, up to a most', async (_, full, first) => {
  await openApp('/', () =>
    mockGet('/api/v1/account', { ...account, displayName: full }),
  )
  const button = await screen.findByRole('button', {
    name: `${full}, your account`,
  })
  const name = within(button).getByText(first)
  expect(name).toHaveClass('max-w-40', 'truncate')
  expect(name.className).not.toMatch(/(^| )w-/)
})

it('keeps the bell and the account unseen until the account arrives', async () => {
  let arrive = () => {}
  const wait = new Promise<void>((resolve) => (arrive = resolve))
  await openApp('/', () =>
    server.use(
      http.get('http://api.test/api/v1/account', async () => {
        await wait
        return HttpResponse.json(account)
      }),
    ),
  )
  // There to be reached all the same.
  const buttons = [
    await bell(),
    screen.getByRole('button', { name: 'Your account' }),
  ]
  for (const button of buttons) expect(button).toHaveClass('opacity-0')
  arrive()
  await screen.findByRole('button', { name: 'Ama Owusu, your account' })
  for (const button of buttons) expect(button).not.toHaveClass('opacity-0')
})

it('shows the bell and the account without a name when it can’t be loaded', async () => {
  await openApp('/', () => mockGetError('/api/v1/account', errors.accessDenied))
  const button = await screen.findByRole('button', { name: 'Your account' })
  await waitFor(() => expect(button).not.toHaveClass('opacity-0'))
  expect(await bell()).not.toHaveClass('opacity-0')
  expect(button).toHaveTextContent(/^$/)
})
