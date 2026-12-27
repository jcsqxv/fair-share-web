import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import { group, groups, pageOf, groceries } from '@/test/data'
import { mockDelete, mockGet, mockPut } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const home = `/groups/${group.id}`
const expense = `${home}/expenses/${groceries.id}`
const expenseUrl = '/api/v1/groups/{groupId}/expenses/{expenseId}'

beforeEach(() => {
  mockGroup()
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
})

type Router = Awaited<ReturnType<typeof openApp>>

const at = (router: Router, path: string) =>
  waitFor(() => expect(router.state.location.pathname).toBe(path))

/** Follows links inside the app, one after another. */
async function visit(router: Router, ...paths: string[]) {
  for (const path of paths) {
    await act(() => router.navigate(path))
    await at(router, path)
  }
}

/** Presses the arrow beside the trail, which should lead to `name`. */
async function back(name: string) {
  const trail = within(
    await screen.findByRole('navigation', { name: 'You are here' }),
  )
  await userEvent.click(
    await trail.findByRole('link', { name: `Back to ${name}` }),
  )
}

it('goes back to the page before, whatever it was', async () => {
  const router = await openApp('/')
  await visit(router, '/notifications', expense)
  await back('Notifications')
  await at(router, '/notifications')
  await back('Home')
  await at(router, '/')
})

it('goes back past a form that was saved', async () => {
  mockPut(expenseUrl, groceries)
  const router = await openApp('/')
  await visit(router, home, expense)
  await userEvent.click(await screen.findByRole('link', { name: 'Edit' }))
  await userEvent.click(
    await screen.findByRole('button', { name: 'Save changes' }),
  )
  await at(router, expense)
  await back('Flat 4B')
  await at(router, home)
})

it('goes back past a form that was left by its address', async () => {
  const router = await openApp(home)
  await visit(router, `${home}/expenses/new`, expense)
  await back('Flat 4B')
  await at(router, home)
})

it('keeps the browser’s own Back in step', async () => {
  const router = await openApp('/')
  await visit(router, home, expense, '/notifications')
  await act(() => router.navigate(-1))
  await at(router, expense)
  await back('Flat 4B')
  await at(router, home)
  // Forward still works, as nothing was added to the history.
  await act(() => router.navigate(1))
  await at(router, expense)
  await back('Flat 4B')
  await at(router, home)
})

it('goes back to the page the trail was used on, like the browser', async () => {
  const router = await openApp('/')
  await visit(router, home, expense)
  await userEvent.click(await screen.findByRole('link', { name: 'Flat 4B' }))
  await at(router, home)
  await back('Groceries')
  await at(router, expense)
})

it('counts the tabs of a group as one page', async () => {
  const router = await openApp('/')
  await visit(router, home)
  await userEvent.click(await screen.findByRole('link', { name: 'Balances' }))
  await at(router, `${home}/balances`)
  await back('Home')
  await at(router, '/')
})

it('names the tab it came from, and shows it in the trail', async () => {
  const router = await openApp('/')
  await visit(router, `${home}/balances`, `${home}/settlements/1`)
  expect(
    await screen.findByRole('navigation', { name: 'You are here' }),
  ).toHaveTextContent('Home/Flat 4B/Balances/Kofi’s payment')
  await back('Balances')
  await at(router, `${home}/balances`)
})

it('goes up when there is no page before, without coming back', async () => {
  const router = await openApp(expense)
  await back('Flat 4B')
  await at(router, home)
  await back('Home')
  await at(router, '/')
})

it('does not go back to an expense that was deleted', async () => {
  mockDelete(expenseUrl, 'deleted')
  const router = await openApp('/')
  await visit(router, home)
  await screen.findByRole('heading', { name: 'Flat 4B' })
  await visit(router, expense, '/notifications', expense)
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await userEvent.click(
    await screen.findByRole('button', { name: 'Delete expense' }),
  )
  await at(router, home)
  await back('Notifications')
  await at(router, '/notifications')
  await back('Flat 4B')
  await at(router, home)
})

it('keeps the filters of the page it goes back to', async () => {
  const router = await openApp('/')
  await act(() => router.navigate(`${home}?category=food`))
  await visit(router, expense)
  await back('Flat 4B')
  await at(router, home)
  expect(router.state.location.search).toBe('?category=food')
})

it('leaves an opened link to the browser when asked for a new tab', async () => {
  const router = await openApp('/')
  await visit(router, home, expense)
  const [arrow] = await screen.findAllByRole('link', {
    name: 'Back to Flat 4B',
  })
  const user = userEvent.setup()
  await user.keyboard('{Meta>}')
  await user.click(arrow!)
  expect(router.state.location.pathname).toBe(expense)
})
