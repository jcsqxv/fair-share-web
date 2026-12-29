import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'

import { account, group, groups, pageOf, toDo } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups'
const toDoUrl = '/api/v1/account/to-do'

beforeEach(() => {
  mockGet('/api/v1/account/join-requests', [])
  mockGet(toDoUrl, [])
})

const card = (name: string) =>
  screen.findByRole('link', { name: new RegExp(`^${name}`) })

const names = () =>
  within(screen.getByRole('main'))
    .getAllByRole('link')
    .map((link) => link.textContent)

/** Groups with a balance, unless `yourBalance` says otherwise. */
const many = (count: number, yourBalance = 100) =>
  Array.from({ length: count }, (_, i) => ({
    ...groups[0]!,
    id: `group-${i}`,
    name: `Group ${i + 1}`,
    yourBalance,
  }))

it('says which way each balance goes, in the group’s own currency', async () => {
  mockGet(url, pageOf(groups))
  await openApp('/')
  expect(await card('Flat 4B')).toHaveTextContent(
    'Flat 4B You are owed GHS 140',
  )
  expect(await card('Lisbon trip')).toHaveTextContent('You owe EUR 62.40')
  const settled = await card('Office lunch')
  expect(settled).toHaveTextContent('Office lunch You’re square')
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
  expect(await card('Flat 4B')).toHaveTextContent('You are owed GHS 140.00')
  expect(await card('Hiking club')).toHaveTextContent('You owe GHS 12.50')
  expect(await card('Lisbon trip')).toHaveTextContent(/You are owed EUR 50$/)
})

it('puts groups without a balance after the others, and archived ones last', async () => {
  const [flat, trip, office, beach] = groups
  mockGet(url, pageOf([beach!, office!, flat!, trip!]))
  await openApp('/')
  await card('Flat 4B')
  expect(
    names().filter((name) => /^(Flat|Lisbon|Office|Beach)/.test(name)),
  ).toEqual([
    expect.stringMatching(/^Flat 4B/),
    expect.stringMatching(/^Lisbon trip/),
    expect.stringMatching(/^Office lunch/),
    expect.stringMatching(
      /^Beach house 2025 Archived, read only You’re square/,
    ),
  ])
})

const items = () => screen.getAllByRole('link', { name: /^Group \d/ })

it.each([3, 4, 5])(
  'shows at most four of %s groups as blocks',
  async (count) => {
    mockGet(url, pageOf(many(count)))
    await openApp('/')
    // A row always shows the decimals, and a block only when it needs them.
    expect(await card('Group 1 ')).toHaveTextContent(/GHS 1$/)
    expect(items()).toHaveLength(count)
    expect(
      items().filter((one) => one.textContent.includes('1.00')),
    ).toHaveLength(Math.max(count - 4, 0))
  },
)

it('shows four blocks and six rows of thirty groups, then six more', async () => {
  mockGet(url, pageOf(many(30), 0, 100))
  await openApp('/')
  expect(await card('Group 4 ')).toHaveTextContent(/GHS 1$/)
  expect(await card('Group 5 ')).toHaveTextContent('GHS 1.00 You are owed')
  expect(items()).toHaveLength(10)
  await userEvent.click(screen.getByRole('button', { name: /Show more/ }))
  expect(items()).toHaveLength(16)
})

it('loads every page, without repeating a group', async () => {
  // Between the two requests, "Lisbon trip" slips to the second page.
  const [first, second, third] = groups
  mockGet(url, ({ searchParams }) =>
    searchParams.get('page') === '0'
      ? { ...pageOf(groups, 0, 2), content: [first!, second!] }
      : { ...pageOf(groups, 1, 2), content: [second!, third!] },
  )
  await openApp('/')
  await card('Office lunch')
  expect(screen.getAllByRole('link', { name: /Lisbon trip/ })).toHaveLength(1)
})

it('greets the person by their first name, and leads to what needs them', async () => {
  mockGet(url, pageOf(groups))
  mockGet(toDoUrl, toDo)
  await openApp('/')
  expect(await screen.findByText('3 need you')).toBeInTheDocument()
  expect(
    screen.getByRole('heading', {
      name: `Hello, ${account.displayName.split(' ')[0]}`,
    }),
  ).toBeInTheDocument()
  const list = screen.getByRole('region', { name: 'Needs you' })
  expect(within(list).getAllByRole('link')).toHaveLength(2)
  await userEvent.click(
    within(list).getByRole('button', { name: 'Show 1 more' }),
  )
  expect(
    within(list)
      .getAllByRole('link')
      .map((link) => [
        // Amounts have a space that never breaks.
        link.textContent.replaceAll('\u00a0', ' '),
        link.getAttribute('href'),
      ]),
  ).toEqual([
    [
      'Kofi says your payment didn’t arrive EUR 62.40, Lisbon trip Fix',
      '/groups/lisbon/settlements/to-fix',
    ],
    [
      'Kofi says they paid you GHS 50.00, Flat 4B Check',
      `/groups/${group.id}/settlements/to-check`,
    ],
    ['Jude wants to join Flat 4B Answer', `/groups/${group.id}/people`],
  ])
})

it('says the full names of two who share a first one', async () => {
  const other = { id: 'other', displayName: 'Kofi Boateng' }
  mockGet(url, pageOf(groups))
  mockGet(toDoUrl, [toDo[0]!, { ...toDo[2]!, person: other }])
  await openApp('/')
  expect(
    await screen.findByRole('link', {
      name: /^Kofi Mensah says they paid you/,
    }),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: /^Kofi Boateng says your payment/ }),
  ).toBeInTheDocument()
})

it('shows two things, and the rest on request', async () => {
  mockGet(url, pageOf(groups))
  mockGet(
    toDoUrl,
    [1, 2, 3, 4, 5].map((n) => ({ ...toDo[0]!, resourceId: `${n}` })),
  )
  await openApp('/')
  const more = await screen.findByRole('button', { name: 'Show 3 more' })
  const claims = () =>
    screen.getAllByRole('link', { name: /says they paid you/ })
  expect(claims()).toHaveLength(2)
  await userEvent.click(more)
  expect(claims()).toHaveLength(5)
  await userEvent.click(screen.getByRole('button', { name: 'Show less' }))
  expect(claims()).toHaveLength(2)
})

it('keeps the groups when what needs the person cannot be loaded', async () => {
  mockGet(url, pageOf(groups))
  mockGetError(toDoUrl, errors.rateLimited)
  await openApp('/')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t load what needs you.',
  )
  expect(screen.queryByText('Nothing needs you')).not.toBeInTheDocument()
  expect(await card('Flat 4B')).toBeInTheDocument()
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
