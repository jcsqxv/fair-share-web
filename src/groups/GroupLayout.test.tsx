import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { expect, it } from 'vitest'

import { queryClient } from '@/app/queryClient'
import { account, group } from '@/test/data'
import { openApp } from '@/test/openApp'
import { server } from '@/test/server'

const url = `http://api.test/api/v1/groups/${group.id}`
const home = `/groups/${group.id}`

const answer = (changes: Partial<typeof group> = {}) =>
  server.use(http.get(url, () => HttpResponse.json({ ...group, ...changes })))

const tabNames = async () => {
  await screen.findByText('Ama Owusu')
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
  expect(screen.getByText(/^3 members, in Ghanaian Cedi/)).toBeInTheDocument()
  expect(await tabNames()).toEqual([
    'Expenses',
    'Balances',
    'Settlements',
    'Recurring',
    'Members',
    'Activity',
    'Settings',
  ])
})

it('hides the admin tabs from other members', async () => {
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
    'Settlements',
    'Recurring',
    'Members',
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

it('offers adding an expense, but not in an archived group', async () => {
  answer()
  const router = await openApp(home)
  expect(
    await screen.findByRole('link', { name: 'Add expense' }),
  ).toHaveAttribute('href', `${home}/expenses/new`)
  expect(screen.queryByText(/archived/)).not.toBeInTheDocument()

  const archived = { ...group, id: 'archived', status: 'ARCHIVED' }
  server.use(
    http.get('http://api.test/api/v1/groups/archived', () =>
      HttpResponse.json(archived),
    ),
  )
  await router.navigate('/groups/archived')
  expect(await screen.findByText(/archived, so it’s read only/)).toBeVisible()
  expect(
    screen.queryByRole('link', { name: 'Add expense' }),
  ).not.toBeInTheDocument()
})

it('says so when the person is not in the group', async () => {
  server.use(
    http.get(url, () =>
      HttpResponse.json(
        { error: { code: 'ACCESS_DENIED', message: 'No', details: [] } },
        { status: 403 },
      ),
    ),
  )
  await openApp(`${home}/balances`)
  expect(
    await screen.findByRole('heading', { name: 'You’re not in this group' }),
  ).toBeInTheDocument()
  expect(
    screen.queryByRole('heading', { name: 'Balances' }),
  ).not.toBeInTheDocument()
})

it.each([
  [429, 'RATE_LIMITED', 'Flat 4B'],
  [403, 'ACCESS_DENIED', 'You’re not in this group'],
])('after a reload fails with %i %s, shows %j', async (status, code, title) => {
  answer()
  await openApp(home)
  await screen.findByRole('heading', { name: 'Flat 4B' })
  server.use(
    http.get(url, () =>
      HttpResponse.json(
        { error: { code, message: 'No', details: [] } },
        { status },
      ),
    ),
  )
  await act(() => queryClient.refetchQueries({ queryKey: ['groups'] }))
  expect(
    await screen.findByRole('heading', { name: title }),
  ).toBeInTheDocument()
})
