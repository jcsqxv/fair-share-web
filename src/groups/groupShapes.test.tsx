import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'

import { groups, pageOf } from '@/test/data'
import { mockGet } from '@/test/mockApi'
import { openApp } from '@/test/openApp'

// All made by one person, so that only the groups themselves tell them apart.
const twelve = Array.from({ length: 12 }, (_, i) => ({
  ...groups[0]!,
  id: `00000000-0000-4000-8000-0000000000${10 + i}`,
  name: `Group ${10 + i}`,
  createdAt: `2026-11-${10 + i}T09:00:00Z`,
  status: i === 11 ? ('ARCHIVED' as const) : ('ACTIVE' as const),
}))

/** The shape of every group linked to within an element, by its address. */
const shapesIn = (element: HTMLElement) =>
  new Map(
    within(element)
      .getAllByRole('link')
      .flatMap((link) => {
        const shape = link.querySelector('svg path')?.getAttribute('d')
        const turn = link.querySelector('svg path')?.getAttribute('transform')
        const to = link.getAttribute('href') ?? ''
        return shape && /^\/groups\/0/.test(to)
          ? [[to, `${shape} ${turn}`] as const]
          : []
      }),
  )

it('gives 12 groups of one maker 12 shapes, the same on home and beside it', async () => {
  localStorage.setItem('sidebars', JSON.stringify({}))
  mockGet('/api/v1/groups', pageOf(twelve))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
  await openApp('/')
  const main = await screen.findByRole('main')
  // Four blocks and six rows at first.
  await userEvent.click(
    await within(main).findByRole('button', { name: 'Show more' }),
  )
  await within(main).findByRole('link', { name: /Group 10/ })
  const home = shapesIn(main)
  // The archived one is behind "Archived" in the sidebar.
  const beside = await screen.findByRole('navigation', { name: /groups/i })
  await within(beside).findByRole('link', { name: /Group 10/ })
  await waitFor(() => expect(shapesIn(beside).size).toBe(11))
  expect(home.size).toBe(12)
  expect(new Set(home.values()).size).toBe(12)
  for (const [to, shape] of shapesIn(beside)) expect(shape).toBe(home.get(to))
})
