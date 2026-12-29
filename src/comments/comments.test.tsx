import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { focusManager } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import {
  ama,
  comment,
  deletedComment,
  esi,
  expense,
  groceries,
  group,
  kofi,
  pageOf,
  settlement,
  taxi,
} from '@/test/data'
import { errors, type MockError } from '@/test/errors'
import { mockDelete, mockGet, mockGetError, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'
import { server } from '@/test/server'

const g = '/api/v1/groups/{groupId}' as const
const expenseUrl = `${g}/expenses/{expenseId}` as const
const url = `${expenseUrl}/comments` as const
const paymentUrl = `${g}/settlements/{settlementId}` as const
const home = `/groups/${group.id}`
const page = `${home}/expenses/taxi-home`

const airport = comment(ama, 'Was this the one\nfrom the airport?', {
  createdAt: '2026-12-25T18:40:00Z',
})
const osu = comment(kofi, 'No, from Osu. See https://example.com/trip')

/** Newest first, as the API lists them. */
let all: ReturnType<typeof comment>[]
let asked: string[]

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date('2026-12-26T12:00:00Z'),
    toFake: ['Date'],
  })
  mockGroup()
  all = [osu, deletedComment(esi, 'BY_AUTHOR'), airport]
  mockComments()
  asked = []
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'GET') asked.push(new URL(request.url).pathname)
  })
})
afterEach(() => {
  server.events.removeAllListeners()
  vi.useRealTimers()
  focusManager.setFocused(undefined)
})

const answer = ({ searchParams }: URL) =>
  pageOf(all, Number(searchParams.get('page') ?? 0))
const mockComments = () => {
  mockGet(url, answer)
  mockGet(`${paymentUrl}/comments`, answer)
  mockGet(expenseUrl, () => ({ ...taxi, commentCount: count() }))
}
const count = () => all.filter(({ deletion }) => !deletion).length

async function open(address = page) {
  const router = await openApp(address)
  await screen.findByRole('heading', { level: 1 })
  return router
}
const part = () => screen.findByRole('region', { name: /^Comments/ })
const rows = async () =>
  within(await part())
    .queryAllByRole('listitem')
    .map((row) => row.textContent.replace(/\s+/g, ' ').trim())
const field = () =>
  screen.getByRole('textbox', { name: 'Everyone in Flat 4B can read this' })
const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => userEvent.click(button(name))
const send = () => press('Comment')

it('lists them oldest first, with who, when and what, and the traces', async () => {
  await open()
  await screen.findByText(/^No, from Osu/)
  expect(await rows()).toEqual([
    'You Yesterday, 18:40 Delete your comment Was this the one from the airport?',
    'Esi deleted a comment',
    'Kofi Today, 09:12 Remove Kofi’s comment No, from Osu. See https://example.com/trip',
  ])
  // Without the deleted one.
  expect(await part()).toHaveAccessibleName('Comments 2')
  expect(screen.getByText(/^Was this the one/)).toHaveClass(
    'whitespace-pre-line',
  )
  expect(within(await part()).queryByRole('link')).toBeNull()
})

it.each([
  [esi, 'BY_AUTHOR', 'Esi deleted a comment'],
  [ama, 'BY_AUTHOR', 'You deleted a comment'],
  [esi, 'BY_ADMIN', 'An admin removed a comment by Esi'],
  [ama, 'BY_ADMIN', 'An admin removed your comment'],
] as const)('says whose comment is gone, and how', async (who, how, words) => {
  all = [deletedComment(who, how)]
  await open()
  expect(await screen.findByText(words)).toBeVisible()
  expect(await part()).toHaveAccessibleName('Comments')
  expect(
    within(await part()).queryByRole('button', { name: /^(Del|Rem)/ }),
  ).toBe(null)
})

it('shows earlier ones above the others', async () => {
  all = Array.from({ length: 45 }, (_, index) =>
    comment(kofi, `Number ${45 - index}`),
  )
  await open()
  const texts = async () =>
    (await rows()).map((row) => Number(/Number (\d+)/.exec(row)?.[1]))
  const upTo45 = (from: number) =>
    Array.from({ length: 46 - from }, (_, index) => from + index)
  await screen.findByText('Number 45')
  expect(await texts()).toEqual(upTo45(26))
  expect(await part()).toHaveAccessibleName('Comments 45')

  // One that is added between two pages moves the rest.
  all = [comment(esi, 'Number 46'), ...all]
  await press('Show earlier comments')
  await screen.findByText('Number 7')
  expect(await texts()).toEqual(upTo45(7))
  // Right above where they were reading.
  expect(screen.getByText('Number 25').closest('li')).toHaveFocus()

  await press('Show earlier comments')
  await screen.findByText('Number 1')
  expect((await texts())[0]).toBe(1)
  expect(
    screen.queryByRole('button', { name: 'Show earlier comments' }),
  ).toBeNull()
})

it('keeps the others when earlier ones can’t be loaded', async () => {
  all = Array.from({ length: 21 }, (_, index) =>
    comment(kofi, `Number ${21 - index}`),
  )
  await open()
  await screen.findByText('Number 21')
  mockGetError(url, errors.notFound)
  await press('Show earlier comments')
  expect(
    await screen.findByText(/Couldn’t load earlier comments/),
  ).toBeVisible()
  expect(screen.getByText('Number 2')).toBeVisible()
  mockComments()
  await press('Show earlier comments')
  expect(await screen.findByText('Number 1')).toBeVisible()
})

/** Keeps what is sent, as the API does. */
const keepSent = () =>
  server.use(
    http.post(
      `http://api.test/api/v1/groups/:g/expenses/:e/comments`,
      async ({ request }) => {
        const { text } = (await request.json()) as { text: string }
        const added = comment(ama, text)
        all = [added, ...all]
        return HttpResponse.json(added, { status: 201 })
      },
    ),
  )

it('adds one, and reloads the comments and numbers but no balance', async () => {
  mockGet(`${g}/expenses`, () =>
    pageOf([expense('Taxi home', [kofi], { commentCount: count() })]),
  )
  const router = await open(home)
  const row = await screen.findByRole('link', { name: /^Taxi home/ })
  expect(row).toHaveTextContent('Kofi paid, 2 comments')
  await userEvent.click(row)
  await screen.findByText(/^No, from Osu/)
  keepSent()
  await userEvent.type(field(), ' Thanks!{Enter}See you. ')
  asked = []
  await send()
  expect(await screen.findByText(/^Thanks!/)).toHaveTextContent(
    'Thanks! See you.',
  )
  expect((await rows()).at(-1)).toMatch(/^You Today, 09:12/)
  expect(field()).toHaveValue('')
  expect(field()).toHaveFocus()
  expect(screen.getByText('Comment added')).toHaveAttribute('role', 'status')
  await waitFor(async () =>
    expect(await part()).toHaveAccessibleName('Comments 3'),
  )
  await waitFor(() => expect(asked).toContain(`/api/v1${page}/comments`))
  expect(asked).toContain(`/api/v1${page}`)
  expect(asked.filter((path) => /balances|to-do|groups$/.test(path))).toEqual(
    [],
  )
  await act(() => router.navigate(home))
  expect(await screen.findByRole('link', { name: /^Taxi home/ })).toBeVisible()
  await waitFor(() =>
    expect(screen.getByRole('link', { name: /^Taxi home/ })).toHaveTextContent(
      'Kofi paid, 3 comments',
    ),
  )
})

it.each(['Control', 'Meta'])('sends with %s and Enter', async (key) => {
  await open()
  const sent = mockPost(url, comment(ama, 'One\nTwo'))
  await userEvent.type(field(), `One{Enter}Two`)
  expect(sent).toEqual([])
  await userEvent.keyboard(`{${key}>}{Enter}{/${key}}`)
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]?.body).toEqual({ text: 'One\nTwo' })
})

it.each<[string, MockError | 'no connection', RegExp]>([
  ['no answer', 'no connection', /Couldn’t reach FairShare/],
  ['a server error', errors.serverError, /Something went wrong on our side/],
  ['too many requests', errors.rateLimited, /again in 12 seconds/],
])('keeps the text and its key after %s', async (_, error, words) => {
  await open()
  const sent = mockPost(url, [error, error, error, comment(ama, 'Hello')])
  await userEvent.type(field(), 'Hello')
  await send()
  expect(await screen.findByRole('alert')).toHaveTextContent(words)
  expect(field()).toHaveValue('Hello')
  await send()
  await waitFor(() => expect(sent).toHaveLength(2))
  await waitFor(() => expect(button('Comment')).toBeEnabled())
  // Something else needs a key of its own, and so does the same later on.
  await userEvent.type(field(), '!')
  await send()
  await waitFor(() => expect(sent).toHaveLength(3))
  await screen.findByRole('button', { name: 'Comment' })
  await send()
  await waitFor(() => expect(field()).toHaveValue(''))
  expect(screen.queryByRole('alert')).toBeNull()
  await userEvent.type(field(), 'Hello!')
  await send()
  await waitFor(() => expect(sent).toHaveLength(5))
  const keys = sent.map(({ key }) => key)
  expect(keys[0]).toMatch(/^[\da-f-]{36}$/)
  expect(keys[1]).toBe(keys[0])
  expect(keys[2]).not.toBe(keys[0])
  expect(keys[3]).toBe(keys[2])
  expect(keys[4]).not.toBe(keys[3])
})

it('shows one once that arrived without an answer', async () => {
  await open()
  const added = comment(ama, 'Hello')
  mockPost(url, ['no connection', added])
  await userEvent.type(field(), 'Hello')
  all = [added, ...all]
  await send()
  await screen.findByRole('alert')
  await waitFor(async () => expect(await rows()).toHaveLength(4))
  await send()
  await waitFor(() => expect(field()).toHaveValue(''))
  expect(await rows()).toHaveLength(4)
})

it('sends nothing empty or too long, and says why', async () => {
  await open()
  const sent = mockPost(url, osu)
  await userEvent.type(field(), '  ')
  await send()
  expect(field()).toHaveAccessibleDescription(/^Write a comment first/)
  expect(field()).toHaveFocus()

  await userEvent.clear(field())
  await userEvent.paste('a'.repeat(449))
  expect(screen.queryByText(/ left$/)).toBeNull()
  await userEvent.paste('b')
  expect(field()).toHaveAccessibleDescription(/^50 characters left/)
  await userEvent.paste('b'.repeat(49))
  expect(field()).toHaveAccessibleDescription(/^1 character left/)
  await userEvent.paste('cc')
  expect(field()).toHaveAccessibleDescription(/^1 character too many/)
  await send()
  expect(field()).toBeInvalid()
  expect(field()).toHaveAccessibleDescription(/^Use at most 500 characters/)
  expect(sent).toEqual([])
})

it('asks before leaving with something typed, but not after sending', async () => {
  const router = await open()
  await userEvent.type(field(), 'Hello')
  await act(() => router.navigate(home))
  const question = await screen.findByRole('alertdialog', {
    name: 'Leave without saving?',
  })
  await userEvent.click(
    within(question).getByRole('button', { name: 'Keep editing' }),
  )
  expect(field()).toHaveValue('Hello')
  keepSent()
  await send()
  await waitFor(() => expect(field()).toHaveValue(''))
  await act(() => router.navigate(home))
  await waitFor(() => expect(router.state.location.pathname).toBe(home))
})

it('says that it changes nothing while the person can object', async () => {
  await open()
  expect(field()).toHaveAccessibleDescription(
    'A comment doesn’t change what you owe. If your part is wrong, use “This isn’t right”.',
  )
})

it('says nothing of the sort when they can’t object', async () => {
  mockGet(expenseUrl, groceries)
  await open()
  expect(field()).not.toHaveAccessibleDescription()
})

it('has no field in an archived group, and says why', async () => {
  mockGet(g, { ...group, status: 'ARCHIVED' })
  mockGet(expenseUrl, { ...taxi, canComment: false, commentCount: 2 })
  await open()
  expect(await part()).toHaveTextContent(
    'Nobody can comment any more, as this group is archived.',
  )
  expect(screen.queryByRole('textbox')).toBeNull()
  // That still works there.
  expect(
    await screen.findByRole('button', { name: 'Delete your comment' }),
  ).toBeVisible()
})

it('has no field on a deleted expense, which says so already', async () => {
  mockGet(expenseUrl, {
    ...taxi,
    deleted: true,
    canComment: false,
    canObject: false,
    commentCount: 2,
  })
  await open()
  await screen.findByText(/^No, from Osu/)
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(await part()).not.toHaveTextContent('any more')
})

it('is left out without comments and without a field', async () => {
  all = []
  mockGet(expenseUrl, { ...taxi, canComment: false })
  await open()
  await waitFor(() => expect(asked).toContain(`/api/v1${page}/comments`))
  expect(screen.queryByRole('heading', { name: /^Comments/ })).toBeNull()
})

it('keeps what was typed when the group is archived meanwhile', async () => {
  await open()
  mockPost(url, errors.archived)
  await userEvent.type(field(), 'Hello')
  mockGet(g, { ...group, status: 'ARCHIVED' })
  mockGet(expenseUrl, { ...taxi, canComment: false, commentCount: 2 })
  await send()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This group has been archived, so nobody can comment any more.',
  )
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Comment' })).toBeNull(),
  )
  expect(field()).toHaveValue('Hello')
})

it('says so in their place when they can’t be loaded', async () => {
  mockGetError(url, errors.accessDenied)
  await open()
  expect(await screen.findByText('Couldn’t load the comments.')).toBeVisible()
  expect(screen.getByRole('region', { name: 'What it changes' })).toBeVisible()
  expect(field()).toBeVisible()
  mockComments()
  await press('Try again')
  expect(await screen.findByText(/^No, from Osu/)).toBeVisible()
})

it('goes by the API for which ones can be deleted', async () => {
  all = [{ ...osu, canDelete: false }, airport]
  await open()
  expect(
    await screen.findByRole('button', { name: 'Delete your comment' }),
  ).toBeVisible()
  expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull()
})

it.each([
  [
    'their own',
    airport,
    'Delete your comment',
    'Delete your comment?',
    'The others see that you deleted one, not what it said.',
    'Delete it',
    'You deleted a comment',
    'BY_AUTHOR',
  ],
  [
    'someone else’s',
    osu,
    'Remove Kofi’s comment',
    'Remove Kofi’s comment?',
    'The others see that an admin removed it, not what it said.',
    'Remove it',
    'An admin removed a comment by Kofi',
    'BY_ADMIN',
  ],
] as const)(
  'deletes %s after a question, and leaves a trace',
  async (_, one, name, title, words, confirm, trace, deletion) => {
    await open()
    const sent = mockDelete(`${url}/{commentId}`, 'deleted')
    await userEvent.click(await screen.findByRole('button', { name }))
    const dialog = screen.getByRole('alertdialog', { name: title })
    expect(dialog).toHaveAccessibleDescription(words)
    await userEvent.click(within(dialog).getByText('Keep it'))
    expect(sent).toEqual([])

    await press(name)
    all = all.map((it) =>
      it.id === one.id ? { ...it, text: null, canDelete: false, deletion } : it,
    )
    asked = []
    await press(confirm)
    const left = await screen.findByText(trace)
    await waitFor(() => expect(left.closest('li')).toHaveFocus())
    expect(sent.map(({ path }) => path)).toEqual([
      `/api/v1${page}/comments/${one.id}`,
    ])
    await waitFor(async () =>
      expect(await part()).toHaveAccessibleName('Comments 1'),
    )
    expect(asked.filter((path) => path.includes('balances'))).toEqual([])
  },
)

it('says when one can’t be deleted', async () => {
  await open()
  mockDelete(`${url}/{commentId}`, 'no connection')
  await userEvent.click(
    await screen.findByRole('button', { name: 'Delete your comment' }),
  )
  await press('Delete it')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'We can’t tell whether it was deleted. Delete it again to be sure.',
  )
  expect(screen.getByText(/^Was this the one/)).toBeVisible()
  expect(button('Delete your comment')).toHaveFocus()
})

it('shows what others wrote once the page gets the focus again', async () => {
  await open()
  await screen.findByText(/^No, from Osu/)
  all = [comment(esi, 'I was there too.'), ...all]
  act(() => focusManager.setFocused(false))
  act(() => focusManager.setFocused(true))
  expect(await screen.findByText('I was there too.')).toBeVisible()
})

it('works the same on a payment', async () => {
  mockGet(paymentUrl, { ...settlement, commentCount: 2 })
  const router = await open(`${home}/settlements/${settlement.id}`)
  await screen.findByText(/^No, from Osu/)
  expect(await part()).toHaveAccessibleName('Comments 2')
  expect(field()).not.toHaveAccessibleDescription()
  const thanks = comment(ama, 'Thanks')
  const sent = mockPost(`${paymentUrl}/comments`, thanks)
  await userEvent.type(field(), 'Thanks')
  await act(() => router.navigate(home))
  await press('Keep editing')
  all = [thanks, ...all]
  asked = []
  await send()
  expect(await screen.findByText('Thanks')).toBeVisible()
  expect(sent[0]?.path).toBe(
    `/api/v1${home}/settlements/${settlement.id}/comments`,
  )
  await waitFor(() => expect(asked).not.toHaveLength(0))
  expect(asked.filter((path) => /balances|to-do/.test(path))).toEqual([])

  const removed = mockDelete(`${paymentUrl}/comments/{commentId}`, 'deleted')
  await press('Remove Kofi’s comment')
  await press('Remove it')
  await waitFor(() => expect(removed).toHaveLength(1))
})

it('says in the list of payments how many there are', async () => {
  mockGet(
    `${g}/settlements`,
    pageOf([
      { ...settlement, commentCount: 1 },
      { ...settlement, id: 'other' },
    ]),
  )
  await open(`${home}/balances`)
  const [first, second] = await screen.findAllByRole('link', {
    name: /Kofi says they paid you/,
  })
  expect(first).toHaveTextContent('Today, 1 comment')
  expect(second).not.toHaveTextContent('comment')
})

it('is where a link to the comments leads', async () => {
  const shown = vi.spyOn(Element.prototype, 'scrollIntoView')
  await open(`${page}#comments`)
  await screen.findByText(/^No, from Osu/)
  const heading = (await part()).querySelector('h2 > span')
  await waitFor(() => expect(heading).toHaveFocus())
  expect(shown.mock.contexts).toContain(await part())
  shown.mockRestore()
})
