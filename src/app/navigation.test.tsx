import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'

import { group } from '@/test/data'
import { mockGet } from '@/test/mockApi'
import { openApp } from '@/test/openApp'

it('names the page and moves focus to it on navigation', async () => {
  mockGet('/api/v1/groups/{groupId}', group)
  await openApp(`/groups/${group.id}`)
  await waitFor(() =>
    expect(document.title).toBe('Expenses, Flat 4B - FairShare'),
  )
  expect(screen.getByRole('main')).not.toHaveFocus()

  await userEvent.click(screen.getByRole('link', { name: 'Balances' }))
  await waitFor(() =>
    expect(document.title).toBe('Balances, Flat 4B - FairShare'),
  )
  expect(screen.getByRole('main')).toHaveFocus()

  await userEvent.click(screen.getByRole('link', { name: 'Notifications' }))
  await waitFor(() => expect(document.title).toBe('Notifications - FairShare'))
  expect(screen.getByRole('main')).toHaveFocus()
})

it('has a page for an unknown address', async () => {
  await openApp('/nowhere')
  expect(
    screen.getByRole('heading', { name: 'Page not found' }),
  ).toBeInTheDocument()
  expect(document.title).toBe('Page not found - FairShare')
})
