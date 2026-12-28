import { createMemoryRouter } from 'react-router'
import { expect, it } from 'vitest'

import { movementOf } from './movement'
import { routes } from './routes'

/** How the app moves from each address to the next. */
async function moving(addresses: (string | -1)[], isWide = true) {
  const [first, ...rest] = addresses
  const router = createMemoryRouter(routes, { initialEntries: [String(first)] })
  const found: string[] = []
  for (const to of rest) {
    const from = router.state
    await (to === -1 ? router.navigate(to) : router.navigate(to))
    found.push(movementOf(from, router.state, isWide).join(' '))
  }
  return found
}

it('goes in and back by how deep a page is', async () => {
  expect(
    await moving(['/', '/groups/a', '/groups/a/expenses/b', '/groups/a', '/']),
  ).toEqual(['in', 'in', 'back', 'back'])
  expect(await moving(['/notifications', '/account', -1])).toEqual([
    'in',
    'back',
  ])
})

it('raises a form, and drops it again', async () => {
  expect(
    await moving([
      '/groups/a',
      '/groups/a/expenses/new',
      '/groups/a',
      '/groups/a/expenses/b/edit',
      '/groups/a/expenses/b',
    ]),
  ).toEqual(['up', 'down', 'up', 'down'])
})

it('goes from step to step in the tour, which itself is raised', async () => {
  expect(
    await moving(['/', '/tour', '/tour/2', '/tour/3', -1, '/tour', '/']),
  ).toEqual(['up', 'in', 'in', 'back', 'back', 'down'])
})

it('stays when only the tab changes, and says how the balance does', async () => {
  expect(
    await moving([
      '/groups/a',
      '/groups/a/balances',
      '/groups/a/people',
      '/groups/a',
      '/groups/b',
    ]),
  ).toEqual(['tab widen', 'tab', 'tab narrow', 'in'])
})

it('stays beside a list, which is a page of its own on a phone', async () => {
  const path = ['/account', '/account/emails', '/account/profile', '/account']
  expect(await moving(path)).toEqual(['tab', 'tab', 'tab'])
  expect(await moving(path, false)).toEqual(['in', 'in', 'back'])
})

it('doesn’t move for another filter', async () => {
  expect(await moving(['/groups/a', '/groups/a?q=food'])).toEqual([''])
})
