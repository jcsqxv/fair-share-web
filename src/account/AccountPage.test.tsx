import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { chooseAppearance } from '@/app/appearance'
import { userManager } from '@/auth/session'
import { forgetDecimals } from '@/money/decimals'
import {
  account,
  currencies,
  group,
  groups,
  ownDetails,
  pageOf,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError, mockPatch, mockDelete } from '@/test/mockApi'
import { openApp } from '@/test/openApp'

const url = '/api/v1/account'
const square = groups.filter(({ yourBalance }) => yourBalance === 0)

beforeEach(() => {
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
  mockGet('/api/v1/account/payment-details', ownDetails)
})
afterEach(() => {
  vi.restoreAllMocks()
  chooseAppearance('device')
})

const onPhone = () =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (media) =>
      Object.assign(new EventTarget(), {
        media,
        matches: false,
      }) as MediaQueryList,
  )
const list = async () =>
  within(await screen.findByRole('navigation', { name: 'Your account' }))
const press = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name }))
const confirm = async (name: string) =>
  userEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', {
      name,
    }),
  )
const text = (element: HTMLElement) =>
  element.textContent.replace(/\s+/g, ' ').trim()

it('lists the sections, with the first one open', async () => {
  await openApp('/account')
  const nav = await list()
  await nav.findByText('2 groups to settle first')
  await nav.findByText('MTN MoMo, Ecobank')
  expect(nav.getAllByRole('link').map(text)).toEqual([
    'Appearance Same as my device',
    'Profile Ama Owusu, GHS',
    'Getting paid MTN MoMo, Ecobank',
    'Colours What they mean',
    'Emails Activity and reminders',
    'How FairShare works The tour, in four steps',
    'Delete your account 2 groups to settle first',
  ])
  expect(nav.getByRole('link', { current: true })).toHaveTextContent(
    'Appearance',
  )
})

it('counts as one page to go back from on a computer', async () => {
  const router = await openApp('/')
  await userEvent.click(
    await screen.findByRole('button', { name: /Ama Owusu/ }),
  )
  await userEvent.click(screen.getByRole('link', { name: 'Your account' }))
  const nav = await list()
  await userEvent.click(nav.getByRole('link', { name: /^Colours/ }))
  await screen.findByRole('heading', { name: 'Colours' })
  // So the keyboard goes on from there.
  expect(nav.getByRole('link', { name: /^Colours/ })).toHaveFocus()
  await userEvent.click(nav.getByRole('link', { name: /^Emails/ }))
  await screen.findByRole('heading', { name: 'Emails' })
  const [back] = screen.getAllByRole('link', { name: 'Back to Home' })
  await userEvent.click(back!)
  await waitFor(() => expect(router.state.location.pathname).toBe('/'))
})

it('goes back to the list on a phone', async () => {
  onPhone()
  const router = await openApp('/account')
  await userEvent.click((await list()).getByRole('link', { name: /^Emails/ }))
  await screen.findByRole('heading', { name: 'Emails' })
  const [back] = screen.getAllByRole('link', { name: 'Back to Your account' })
  await userEvent.click(back!)
  await waitFor(() => expect(router.state.location.pathname).toBe('/account'))
})

it('leads up to the list on a phone, when a section was opened first', async () => {
  onPhone()
  await openApp('/account/profile')
  const [back] = await screen.findAllByRole('link', {
    name: 'Back to Your account',
  })
  expect(back).toHaveAttribute('href', '/account')
})

it('says which account it is', async () => {
  await openApp('/account')
  expect(await screen.findByText(account.email)).toBeInTheDocument()
  expect(screen.getByText(account.displayName)).toBeInTheDocument()
})

it('changes the appearance at once', async () => {
  await openApp('/account/appearance')
  await userEvent.click(await screen.findByRole('radio', { name: 'Dark' }))
  expect(document.documentElement.style.colorScheme).toBe('dark')
  expect(
    (await list()).getByRole('link', { name: /^Appearance/ }),
  ).toHaveTextContent('Dark')
})

it('saves a new name, which shows at once', async () => {
  const renamed = { ...account, displayName: 'Ama Mensah' }
  const sent = mockPatch(url, renamed)
  await openApp('/account/profile')
  const field = await screen.findByRole('textbox', { name: 'Your name' })
  await userEvent.clear(field)
  await press('Save changes')
  expect(field).toHaveAccessibleDescription('Enter your name')
  expect(field).toHaveFocus()
  await userEvent.type(field, 'Al')
  expect(field).toHaveAccessibleDescription('Use at least 3 characters')
  await userEvent.clear(field)
  await userEvent.type(field, ' Ama Mensah ')
  mockGet(url, renamed)
  await press('Save changes')
  expect(await screen.findByText('Changes saved')).toBeInTheDocument()
  expect(sent.map(({ body }) => body)).toEqual([{ displayName: 'Ama Mensah' }])
  expect(screen.getByText('Ama Mensah, GHS')).toBeInTheDocument()
  expect(
    within(screen.getByRole('banner')).getByRole('button', {
      name: 'Ama Mensah, your account',
    }),
  ).toBeInTheDocument()
})

it('switches one kind of email', async () => {
  const off = { ...account, activityEmails: false }
  const sent = mockPatch(url, off)
  await openApp('/account/emails')
  const box = await screen.findByRole('checkbox', { name: 'Activity' })
  mockGet(url, off)
  await userEvent.click(box)
  expect(await screen.findByText('Reminders only')).toBeInTheDocument()
  expect(box).not.toBeChecked()
  expect(sent.map(({ body }) => body)).toEqual([{ activityEmails: false }])
})

it('puts the choice back when it can’t be saved', async () => {
  mockPatch(url, 'no connection')
  await openApp('/account/emails')
  const box = await screen.findByRole('checkbox', { name: 'Reminders' })
  await userEvent.click(box)
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t reach FairShare.',
  )
  expect(box).toBeChecked()
})

it('lists what to settle before deleting', async () => {
  await openApp('/account/delete')
  expect(text(await screen.findByRole('link', { name: /^Lisbon trip/ }))).toBe(
    'Lisbon trip You owe EUR 62.40',
  )
  expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull()
})

it('waits for the currencies before it shows amounts', async () => {
  forgetDecimals()
  localStorage.clear()
  mockGet('/api/v1/currencies/supported', currencies)
  await openApp('/account/delete')
  expect(text(await screen.findByRole('link', { name: /^Lisbon trip/ }))).toBe(
    'Lisbon trip You owe EUR 62.40',
  )
})

it('deletes after asking, then leaves for Keycloak without the tokens', async () => {
  mockGet('/api/v1/groups', pageOf(square))
  const sent = mockDelete(url, 'deleted')
  // Can't be reached. What happens there is tested in a browser.
  const leave = vi
    .spyOn(userManager.metadataService, 'getAuthorizationEndpoint')
    .mockRejectedValue(new TypeError('Failed to fetch'))
  chooseAppearance('dark')
  await openApp('/account/delete')
  expect(
    await screen.findByText(
      /at once.*phone number and where you get paid are deleted too.*second step your email and password.*“Deleted user”/,
    ),
  ).toBeInTheDocument()
  await press('Delete my account')
  expect(screen.getByRole('alertdialog')).toHaveTextContent(
    /email and password go too, in a second step/,
  )
  expect(sent).toEqual([])
  await confirm('Delete account')
  expect(
    await screen.findByRole('heading', { name: 'Your account is deleted' }),
  ).toBeInTheDocument()
  expect(sent).toHaveLength(1)
  expect(leave).toHaveBeenCalledOnce()
  expect(localStorage.getItem('appearance')).toBeNull()
  expect(screen.getByText(/^Your sign-in still exists/)).toBeInTheDocument()
  expect(await userManager.getUser()).toBeNull()
})

it('lists what the API says is in the way, and stays signed in', async () => {
  mockGet('/api/v1/groups', pageOf(square))
  mockDelete(url, {
    status: 400,
    code: 'ACCOUNT_DELETION_BLOCKED',
    message: "Your account can't be deleted until 1 group(s) are sorted out",
    details: [
      { field: group.id, message: 'You’re the only admin of Flat 4B.' },
    ],
  })
  const leave = vi.spyOn(
    userManager.metadataService,
    'getAuthorizationEndpoint',
  )
  await openApp('/account/delete')
  await press('Delete my account')
  await confirm('Delete account')
  const alert = within(await screen.findByRole('alert'))
  expect(alert.getByText(/^Nothing was deleted/)).toBeInTheDocument()
  expect(alert.getByRole('link', { name: /only admin/ })).toHaveAttribute(
    'href',
    `/groups/${group.id}`,
  )
  expect(leave).not.toHaveBeenCalled()
})

it('offers no deletion while it can’t check', async () => {
  mockGetError('/api/v1/groups', errors.rateLimited)
  await openApp('/account/delete')
  expect(await screen.findByText(/^Couldn’t check whether/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull()
})

it('signs out after asking, and signs in again from there', async () => {
  const leave = vi
    .spyOn(userManager, 'signoutRedirect')
    .mockImplementation(() => userManager.removeUser())
  const enter = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue()
  await openApp('/account/profile')
  await press('Ama Owusu, your account')
  await press('Sign out')
  expect(leave).not.toHaveBeenCalled()
  await confirm('Sign out')
  expect(
    await screen.findByRole('heading', { name: 'You’re signed out' }),
  ).toBeInTheDocument()
  expect(leave).toHaveBeenCalledOnce()
  await press('Sign in')
  expect(enter).toHaveBeenCalledExactlyOnceWith({ state: { returnTo: '/' } })
})

it('ends the session here when Keycloak can’t be reached', async () => {
  vi.spyOn(userManager, 'signoutRedirect').mockRejectedValue(new Error('down'))
  chooseAppearance('light')
  await openApp('/account')
  await press('Ama Owusu, your account')
  await press('Sign out')
  await confirm('Sign out')
  expect(
    await screen.findByRole('heading', { name: 'You’re signed out here' }),
  ).toBeInTheDocument()
  expect(await userManager.getUser()).toBeNull()
  expect(document.documentElement).not.toHaveAttribute('data-appearance')
  expect(localStorage.getItem('appearance')).toBeNull()
})

it('says what another currency changes, before it is saved', async () => {
  mockGet('/api/v1/currencies/supported', currencies)
  await openApp('/account/profile')
  const field = await screen.findByRole('combobox', { name: 'Your currency' })
  await within(field).findByRole('option', { name: /^USD/ })
  const usual = /^New groups start with it/
  const note = () =>
    screen
      .getAllByRole('status')
      .map(({ textContent }) => textContent)
      .find((words) => words.startsWith('Your groups keep'))
  expect(screen.getByText(usual)).toBeVisible()
  expect(note()).toBeUndefined()

  await userEvent.selectOptions(field, 'USD')
  expect(note()).toBe(
    'Your groups keep their own currency. What you owe and what you’re owed doesn’t change. From now on, new expenses also show your share in USD, and new groups start with it.',
  )
  expect(screen.queryByText(usual)).toBeNull()

  await userEvent.selectOptions(field, 'GHS')
  expect(note()).toBeUndefined()
  expect(screen.getByText(usual)).toBeVisible()
})
