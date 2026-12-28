import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { group, groups, pageOf, toDo } from '@/test/data'
import { mockGet } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

// Which part throws while it is drawn.
const broken = vi.hoisted(() => ({ page: false, bar: false, field: false }))

vi.mock(import('@/notifications/NotificationsPage'), async (original) => {
  const { NotificationsPage } = await original()
  return {
    NotificationsPage: () => {
      if (broken.page) throw new Error('secret detail')
      return <NotificationsPage />
    },
  }
})

vi.mock(import('./TopBar'), async (original) => {
  const { TopBar } = await original()
  return {
    TopBar: () => {
      if (broken.bar) throw new Error('secret detail')
      return <TopBar />
    },
  }
})

vi.mock(import('@/components/PhotosField'), async (original) => {
  const { PhotosField } = await original()
  return {
    PhotosField: (props: ComponentProps<typeof PhotosField>) => {
      if (broken.field) throw new Error('secret detail')
      return <PhotosField {...props} />
    },
  }
})

const crashed = () =>
  screen.findByRole('heading', { name: 'Something went wrong' })

const press = (name: string) =>
  userEvent.click(screen.getByRole('button', { name }))

let log: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  Object.assign(broken, { page: false, bar: false, field: false })
  log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  mockGet('/api/v1/notifications', pageOf([]))
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/to-do', toDo)
  mockGet('/api/v1/account/join-requests', [])
})

afterEach(() => vi.restoreAllMocks())

it('keeps the top bar, and the error to the console', async () => {
  broken.page = true
  await openApp('/notifications')
  await crashed()
  expect(screen.getByRole('banner')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('secret detail')
  expect(log.mock.calls.flat().join(' ')).toContain('secret detail')
  expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute(
    'href',
    '/',
  )
})

it('draws the page again on Try again', async () => {
  broken.page = true
  await openApp('/notifications')
  await crashed()
  broken.page = false
  await press('Try again')
  expect(
    await screen.findByRole('heading', { name: 'Notifications' }),
  ).toBeInTheDocument()
})

it('is gone on another page', async () => {
  broken.page = true
  const router = await openApp('/notifications')
  await crashed()
  await router.navigate('/groups/new')
  expect(
    await screen.findByRole('heading', { name: 'New group' }),
  ).toBeInTheDocument()
})

it('has a page of its own when the top bar is what crashed', async () => {
  broken.bar = true
  await openApp('/notifications')
  await crashed()
  expect(screen.getByRole('link', { name: 'Go to Home' })).toBeInTheDocument()
  broken.bar = false
  await press('Try again')
  expect(
    await screen.findByRole('heading', { name: 'Notifications' }),
  ).toBeInTheDocument()
})

it('lets go of a form with changes', async () => {
  mockGroup()
  const router = await openApp(`/groups/${group.id}/expenses/new`)
  const title = await screen.findByLabelText('What for?')
  broken.field = true
  await userEvent.type(title, 'G')
  await crashed()
  const reload = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(reload)
  expect(reload.defaultPrevented).toBe(false)
  await router.navigate('/')
  expect(router.state.location.pathname).toBe('/')
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
})
