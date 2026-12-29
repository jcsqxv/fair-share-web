import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import { group, groups, notification, pageOf, settlement } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError, mockPatch } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/notifications'
const paid = notification('SETTLEMENT_INITIATED', 'Kofi says it’s paid', {
  resourceType: 'SETTLEMENT',
  resourceId: settlement.id,
})

beforeEach(() => {
  mockGroup()
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
  mockGet(`${url}/unread-count`, { count: 1 })
})

/**
 * A button in the bar. The menus' library draws it a second time right after the
 * first, and a press on the one that goes would be lost.
 */
async function inBar(name: RegExp) {
  await screen.findByRole('button', { name })
  await act(async () => undefined)
  return screen.getByRole('button', { name })
}
const bell = () => inBar(/^Notifications/)
const account = () => inBar(/your account$/)
const panel = (name: string) => screen.queryByRole('dialog', { name })

it('lists the newest five unread, asked for once it opens', async () => {
  const asked = vi.fn()
  mockGet(url, ({ searchParams }) => {
    asked(searchParams.toString())
    return pageOf([paid])
  })
  await openApp('/')
  const button = await bell()
  expect(asked).not.toHaveBeenCalled()
  await userEvent.click(button)
  const list = within(panel('Notifications')!)
  expect(list.getByRole('heading', { name: 'Unread' })).toBeInTheDocument()
  expect(
    await list.findByRole('link', { name: /^Kofi says it’s paid Flat 4B/ }),
  ).toHaveAttribute('href', `/notifications/${paid.id}`)
  expect(asked).toHaveBeenCalledExactlyOnceWith('read=false&size=5')
  // Nothing is decided from here.
  expect(list.queryByRole('button')).toBeNull()
})

it('says when nothing is unread, and leads to all of them', async () => {
  mockGet(url, pageOf([]))
  const router = await openApp('/')
  await userEvent.click(await bell())
  const list = within(panel('Notifications')!)
  expect(
    await list.findByText('Nothing new since you last looked.'),
  ).toBeInTheDocument()
  await userEvent.click(
    list.getByRole('link', { name: 'Show all notifications' }),
  )
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/notifications'),
  )
  expect(panel('Notifications')).toBeNull()
})

it('says when the list can’t be loaded', async () => {
  mockGetError(url, errors.accessDenied)
  await openApp('/')
  await userEvent.click(await bell())
  expect(
    await screen.findByRole('button', { name: 'Try again' }),
  ).toBeInTheDocument()
})

it('goes to what a notification is about on a phone, and reads it', async () => {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (media) =>
      Object.assign(new EventTarget(), {
        media,
        matches: false,
      }) as MediaQueryList,
  )
  mockGet(url, pageOf([paid]))
  const sent = mockPatch(`${url}/{notificationId}/read`, {
    ...paid,
    read: true,
  })
  const router = await openApp('/')
  await userEvent.click(await bell())
  await userEvent.click(await screen.findByRole('link', { name: /^Kofi says/ }))
  await waitFor(() =>
    expect(router.state.location.pathname).toBe(
      `/groups/${group.id}/settlements/${settlement.id}`,
    ),
  )
  await waitFor(() => expect(sent).toHaveLength(1))
  vi.restoreAllMocks()
})

it('has one menu open at a time, and closes it with Escape or a press', async () => {
  mockGet(url, pageOf([]))
  await openApp('/')
  const name = await account()
  await userEvent.click(name)
  const menu = within(panel('Your account')!)
  expect(menu.getByText('Ama Owusu')).toBeInTheDocument()
  expect(menu.getByRole('link', { name: 'Your account' })).toHaveAttribute(
    'href',
    '/account',
  )
  expect(panel('Your account')).toHaveFocus()

  await userEvent.click(await bell())
  expect(panel('Your account')).toBeNull()
  expect(panel('Notifications')).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  expect(panel('Notifications')).toBeNull()
  await waitFor(async () => expect(await bell()).toHaveFocus())

  await userEvent.click(name)
  await userEvent.click(name)
  expect(panel('Your account')).toBeNull()

  await userEvent.click(name)
  await userEvent.click(screen.getByRole('main'))
  expect(panel('Your account')).toBeNull()
})
