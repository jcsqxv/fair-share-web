import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import { queryClient } from '@/app/queryClient'
import { account, group } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}'
const home = `/groups/${group.id}`

beforeEach(() => mockGroup())

const answer = (changes: Partial<typeof group> = {}) =>
  mockGet(url, { ...group, ...changes })

const tabNames = async () => {
  await screen.findByRole('button', { name: /Ama Owusu/ })
  const tabs = await screen.findByRole('navigation', { name: 'Flat 4B' })
  return within(tabs)
    .getAllByRole('link')
    .map((link) => link.textContent)
}

it('shows the group and every tab to an admin', async () => {
  answer()
  await openApp(home)
  expect(
    await screen.findByRole('heading', { name: 'Flat 4B' }),
  ).toBeInTheDocument()
  expect(screen.getByText(/3 members$/, { selector: 'p' })).toHaveTextContent(
    /^Ghanaian cedi, GHS \(GH₵\)\. 3 members$/,
  )
  expect(await tabNames()).toEqual([
    'Expenses',
    'Balances',
    'People',
    'Settings',
  ])
})

it('shows the same tabs to other members', async () => {
  answer({
    activeMembers: group.activeMembers.map((member) => ({
      ...member,
      role: member.userId === account.id ? 'MEMBER' : 'ADMIN',
    })),
  })
  await openApp(home)
  expect(await tabNames()).toEqual([
    'Expenses',
    'Balances',
    'People',
    'Settings',
  ])
})

it('marks only the open tab', async () => {
  answer()
  await openApp(home)
  await userEvent.click(await screen.findByRole('link', { name: 'Balances' }))
  expect(
    await screen.findByRole('heading', { name: 'Balances' }),
  ).toBeInTheDocument()
  expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent(
    'Balances',
  )
})

it.each([
  ['settlements', 'balances', 'Balances'],
  ['recurring-expenses', '', 'Expenses'],
  ['members', 'people', 'People'],
  // Emails point at this one.
  ['join-requests', 'people', 'People'],
])('still opens the old address %s', async (old, path, tab) => {
  answer()
  const router = await openApp(`${home}/${old}`)
  await waitFor(() =>
    expect(router.state.location.pathname).toBe(
      path ? `${home}/${path}` : home,
    ),
  )
  expect(
    await screen.findByRole('link', { name: tab, current: 'page' }),
  ).toBeInTheDocument()
})

it('has tabs only on the tabs themselves', async () => {
  answer()
  await openApp(`${home}/expenses/1`)
  await screen.findByRole('heading', { name: 'Groceries' })
  expect(screen.queryByRole('navigation', { name: 'Flat 4B' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Add expense' })).toBeNull()
})

it('offers adding an expense, but not in an archived group', async () => {
  answer()
  const router = await openApp(home)
  // An empty group offers it twice, first beside the name.
  const [add] = await screen.findAllByRole('link', { name: 'Add expense' })
  expect(add).toHaveAttribute('href', `${home}/expenses/new`)
  expect(screen.queryByText(/archived/i)).not.toBeInTheDocument()

  answer({ id: 'archived', status: 'ARCHIVED' })
  await router.navigate('/groups/archived')
  expect(await screen.findByText(/Archived, read only$/)).toBeVisible()
  expect(
    screen.queryByRole('link', { name: 'Add expense' }),
  ).not.toBeInTheDocument()
})

it('shows two lines of the description, and the rest when asked', async () => {
  const height = vi
    .spyOn(Element.prototype, 'scrollHeight', 'get')
    .mockReturnValue(90)
  const description = 'Four nights in Alfama.\nTaxis, dinners and tickets.'
  answer({ description })
  await openApp(home)
  const more = await screen.findByRole('button', { name: /^More/ })
  const text = screen.getByText(/^Four nights/)
  expect(text).toHaveClass('line-clamp-2')
  await userEvent.click(more)
  expect(text).not.toHaveClass('line-clamp-2')
  await userEvent.click(screen.getByRole('button', { name: /^Less/ }))
  expect(text).toHaveClass('line-clamp-2')
  height.mockRestore()
})

it('has nothing to open when the description fits', async () => {
  answer({ description: 'Rent, food and bills for the flat' })
  await openApp(home)
  expect(await screen.findByText(/^Rent, food/)).toBeVisible()
  expect(screen.queryByRole('button', { name: /^More/ })).toBeNull()
})

it('says so when the person is not in the group', async () => {
  mockGetError(url, errors.accessDenied)
  await openApp(`${home}/balances`)
  expect(
    await screen.findByRole('heading', { name: 'You’re not in this group' }),
  ).toBeInTheDocument()
  expect(
    screen.queryByRole('heading', { name: 'Balances' }),
  ).not.toBeInTheDocument()
})

it.each([
  [errors.rateLimited, 'Flat 4B'],
  [errors.accessDenied, 'You’re not in this group'],
])('after a reload fails with $code, shows %j', async (error, title) => {
  answer()
  await openApp(home)
  await screen.findByRole('heading', { name: 'Flat 4B' })
  mockGetError(url, error)
  await act(() => queryClient.refetchQueries({ queryKey: ['groups'] }))
  expect(
    await screen.findByRole('heading', { name: title }),
  ).toBeInTheDocument()
})
