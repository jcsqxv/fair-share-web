import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OidcClient } from 'oidc-client-ts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { chooseAppearance } from '@/app/appearance'
import { userManager } from '@/auth/session'
import { forgetDecimals } from '@/money/decimals'
import { account, currencies, groups, ownDetails, pageOf } from '@/test/data'
import { errors } from '@/test/errors'
import {
  mockDeleteAccount,
  mockGet,
  mockGetError,
  mockPatch,
} from '@/test/mockApi'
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
  // The sidebar has a link to it too.
  const main = within(await screen.findByRole('main'))
  expect(text(await main.findByRole('link', { name: /^Lisbon trip/ }))).toBe(
    'Lisbon trip You owe EUR 62.40',
  )
  expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull()
})

it('waits for the currencies before it shows amounts', async () => {
  forgetDecimals()
  localStorage.clear()
  mockGet('/api/v1/currencies/supported', currencies)
  await openApp('/account/delete')
  // The sidebar has a link to it too.
  const main = within(await screen.findByRole('main'))
  expect(text(await main.findByRole('link', { name: /^Lisbon trip/ }))).toBe(
    'Lisbon trip You owe EUR 62.40',
  )
})

it('sends to Keycloak after asking, and deletes nothing yet', async () => {
  mockGet('/api/v1/groups', pageOf(square))
  const sent = mockDeleteAccount({ signInDeleted: true })
  // Can't be reached. What happens there is tested in a browser.
  vi.spyOn(OidcClient.prototype, 'createSigninRequest').mockRejectedValue(
    new TypeError('Failed to fetch'),
  )
  await openApp('/account/delete')
  expect(
    await screen.findByText(
      /at once.*Your name, email, password, phone number and where you get paid are deleted.*“Deleted user”/,
    ),
  ).toBeInTheDocument()
  await press('Delete account')
  expect(screen.getByRole('alertdialog')).toHaveTextContent(
    'This can’t be undone. Next, you confirm with your password. Until then, nothing is deleted.',
  )
  await confirm('Keep my account')
  expect(OidcClient.prototype.createSigninRequest).not.toHaveBeenCalled()
  await press('Delete account')
  await confirm('Continue')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t reach the sign-in page, so nothing was deleted.',
  )
  expect(
    OidcClient.prototype.createSigninRequest,
  ).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ prompt: 'login' }),
  )
  expect(sent).toEqual([])
  expect(screen.getByRole('button', { name: 'Delete account' })).toBeEnabled()
})

it('names Google to someone who signs in with it', async () => {
  mockGet('/api/v1/groups', pageOf(square))
  await openApp('/account/delete', () =>
    mockGet(url, { ...account, linkedProviders: ['google'] }),
  )
  await press('Delete account')
  expect(screen.getByRole('alertdialog')).toHaveTextContent(
    'Next, you confirm with Google.',
  )
})

it('names both to someone who has a password and Google', async () => {
  mockGet('/api/v1/groups', pageOf(square))
  await openApp('/account/delete', () =>
    mockGet(url, { ...account, linkedProviders: ['keycloak', 'google'] }),
  )
  await press('Delete account')
  expect(screen.getByRole('alertdialog')).toHaveTextContent(
    'Next, you confirm with your password or Google.',
  )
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
