import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import { group, groups, pageOf } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups'

beforeEach(() => mockGet('/api/v1/account/join-requests', []))

const card = (name: string) =>
  screen.findByRole('link', { name: new RegExp(`^${name}`) })

it('says which way each balance goes, in the group’s own currency', async () => {
  mockGet(url, pageOf(groups))
  await openApp('/')
  expect(await card('Flat 4B')).toHaveTextContent('You are owedGHS 140')
  expect(await card('Lisbon trip')).toHaveTextContent('You oweEUR 62.40')
  const settled = await card('Office lunch')
  expect(settled).toHaveTextContent('You’re square')
  expect(settled).not.toHaveTextContent('0.00')
  expect(settled).toHaveTextContent('1 member,')
  expect(await card('Flat 4B')).toHaveAttribute('href', `/groups/${group.id}`)
})

it('shows decimals on every balance in a currency when one has them', async () => {
  const [flat, trip] = groups
  mockGet(
    url,
    pageOf([
      { ...flat!, yourBalance: 14000 },
      { ...flat!, id: 'other', name: 'Hiking club', yourBalance: -1250 },
      { ...trip!, yourBalance: 5000 },
    ]),
  )
  await openApp('/')
  expect(await card('Flat 4B')).toHaveTextContent('You are owedGHS 140.00')
  expect(await card('Hiking club')).toHaveTextContent('You oweGHS 12.50')
  expect(await card('Lisbon trip')).toHaveTextContent(/You are owedEUR 50$/)
})

it('keeps archived groups apart', async () => {
  mockGet(url, pageOf(groups))
  await openApp('/')
  const heading = await screen.findByRole('heading', { name: 'Archived' })
  const section = heading.closest('section')!
  expect(within(section).getAllByRole('link')).toHaveLength(1)
  expect(await card('Beach house 2025')).toHaveTextContent(
    '3 members, read only',
  )
})

it('loads further pages on request, without repeating a group', async () => {
  // Between the two requests, "Lisbon trip" slips to the second page.
  const [first, second, third] = groups
  mockGet(url, ({ searchParams }) =>
    searchParams.get('page') === '0'
      ? { ...pageOf(groups, 0, 2), content: [first!, second!] }
      : { ...pageOf(groups, 1, 2), content: [second!, third!] },
  )
  await openApp('/')
  await card('Lisbon trip')
  expect(
    screen.queryByRole('link', { name: /Office lunch/ }),
  ).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
  await card('Office lunch')
  expect(screen.getAllByRole('link', { name: /Lisbon trip/ })).toHaveLength(1)
  expect(
    screen.queryByRole('button', { name: 'Show more' }),
  ).not.toBeInTheDocument()
})

it('keeps the list when the next page fails', async () => {
  mockGet(url, pageOf(groups, 0, 2))
  await openApp('/')
  await card('Lisbon trip')
  mockGetError(url, errors.rateLimited)
  await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t load more groups.',
  )
  expect(await card('Lisbon trip')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Show more' })).toBeEnabled()
})

it('says what to do without any groups', async () => {
  mockGet(url, pageOf([]))
  await openApp('/')
  expect(
    await screen.findByRole('heading', { name: 'Make your first group' }),
  ).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'New group' })).toHaveAttribute(
    'href',
    '/groups/new',
  )
})

it('explains when the groups cannot be loaded', async () => {
  mockGetError(url, errors.rateLimited)
  await openApp('/')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Too many requests',
  )
})
