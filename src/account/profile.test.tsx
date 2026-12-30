import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { keepOutcome, type KeycloakAction } from '@/auth/keycloakPage'
import { userManager } from '@/auth/session'
import { account, groups, ownDetails, pageOf } from '@/test/data'
import { errors } from '@/test/errors'
import {
  mockDelete,
  mockGet,
  mockGetError,
  mockPatch,
  mockPost,
  mockPut,
} from '@/test/mockApi'
import { openApp } from '@/test/openApp'
import { testUser } from '@/test/user'

const url = '/api/v1/account'
const detailsUrl = `${url}/payment-details` as const
const withPhone = {
  ...account,
  phoneNumber: '+233245550134',
  phoneNumberShownIn: [
    { id: 'flat', name: 'Flat 4B' },
    { id: 'lisbon', name: 'Lisbon trip' },
  ],
}

beforeEach(() => {
  mockGet('/api/v1/groups', pageOf(groups))
  mockGet('/api/v1/account/join-requests', [])
  mockGet('/api/v1/account/to-do', [])
  mockGet(detailsUrl, ownDetails)
})
afterEach(() => {
  vi.restoreAllMocks()
  keepOutcome(undefined, '')
})

const press = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name }))
const answer = async (name: string) =>
  userEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', {
      name,
    }),
  )
const openProfile = (as = account) =>
  openApp('/account/profile', () => mockGet(url, as))
const phone = () => screen.findByLabelText('Phone number, optional')
const code = () => screen.findByLabelText('Country code')

it('starts with the country of the currency, and saves a number', async () => {
  const sent = mockPatch(url, withPhone)
  await openProfile()
  expect(await code()).toHaveValue('GH')
  expect(await phone()).toHaveValue('')
  expect(screen.getByText(/^Nobody sees it until you show it/)).toBeVisible()
  await userEvent.type(await phone(), '024 555 0134')
  mockGet(url, withPhone)
  await press('Save changes')
  expect(await screen.findByText('Changes saved')).toBeInTheDocument()
  expect(sent.map(({ body }) => body)).toEqual([
    { phoneNumber: '+233245550134' },
  ])
  expect(await phone()).toHaveValue('24 555 0134')
})

it('takes the country from a pasted number, and says so', async () => {
  await openProfile()
  await userEvent.click(await phone())
  await userEvent.paste('0044 20 7946 0018')
  expect(await code()).toHaveValue('GB')
  expect(await phone()).toHaveValue('207 946 0018')
  expect(
    screen.getByText('Country code: United Kingdom, +44'),
  ).toBeInTheDocument()
})

it('leaves a country code alone while it is typed', async () => {
  await openProfile()
  await userEvent.type(await phone(), '+390655501234')
  expect(await phone()).toHaveValue('+390655501234')
  await userEvent.tab()
  expect(await code()).toHaveValue('IT')
  expect(await phone()).toHaveValue('065 550 1234')
})

it('says what is wrong with a number, and sends nothing', async () => {
  const sent = mockPatch(url, withPhone)
  await openProfile()
  await userEvent.type(await phone(), '24')
  await press('Save changes')
  expect(await phone()).toHaveAccessibleDescription('That number is too short')
  expect(await phone()).toHaveFocus()
  expect(sent).toEqual([])
})

it('asks before it removes a number that is shown somewhere', async () => {
  const sent = mockPatch(url, account)
  await openProfile(withPhone)
  expect(
    await screen.findByText(
      'Shown in Flat 4B and Lisbon trip. You choose this in each group, under People. Other groups can’t see it.',
    ),
  ).toBeVisible()
  await userEvent.clear(await phone())
  await press('Save changes')
  expect(await screen.findByRole('alertdialog')).toHaveAccessibleDescription(
    'It’s shown in Flat 4B and Lisbon trip, and goes from there too.',
  )
  await answer('Keep it')
  expect(sent).toEqual([])
  await press('Save changes')
  mockGet(url, account)
  await answer('Remove')
  expect(await screen.findByText('Changes saved')).toBeInTheDocument()
  expect(sent.map(({ body }) => body)).toEqual([{ phoneNumber: '' }])
})

it('removes a number that shows nowhere without asking', async () => {
  const sent = mockPatch(url, account)
  await openProfile({ ...withPhone, phoneNumberShownIn: [] })
  await userEvent.clear(await phone())
  await press('Save changes')
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(screen.queryByRole('alertdialog')).toBeNull()
})

it.each([
  ['email', 'UPDATE_EMAIL'],
  ['password', 'UPDATE_PASSWORD'],
])('opens Keycloak’s page for the %s', async (name, action) => {
  const leave = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue()
  await openProfile()
  await press(`Change your ${name}`)
  expect(leave).toHaveBeenCalledExactlyOnceWith({
    state: { returnTo: '/account/profile', action },
    extraQueryParams: { kc_action: action },
  })
})

it('asks about changes in the form first', async () => {
  const leave = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue()
  await openProfile()
  await userEvent.type(await phone(), '24 555')
  await press('Change your password')
  await answer('Keep editing')
  expect(leave).not.toHaveBeenCalled()
  expect(await phone()).toHaveValue('24 555')
  await press('Change your password')
  await answer('Leave')
  expect(leave).toHaveBeenCalledOnce()
})

it('stays when Keycloak can’t be reached', async () => {
  vi.spyOn(userManager, 'signinRedirect').mockRejectedValue(new TypeError())
  await openProfile()
  await press('Change your email')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t reach the sign-in page.',
  )
  expect(
    screen.getByRole('button', { name: 'Change your email' }),
  ).toBeEnabled()
})

const comeBack = (action: KeycloakAction, status: string) => {
  keepOutcome({ action }, `?code=1&state=2&kc_action_status=${status}`)
  return openProfile()
}

it('says that the password changed, once', async () => {
  const router = await comeBack('UPDATE_PASSWORD', 'success')
  expect(await screen.findByText('Password changed')).toBeInTheDocument()
  await press(/your account$/)
  await press('Sign out')
  await answer('Stay signed in')
  await userEvent.keyboard('{Escape}')
  await act(() => router.navigate('/account/colours'))
  mockGet('/api/v1/groups', pageOf([]))
  await waitFor(
    () => expect(screen.queryByText('Password changed')).toBeNull(),
    { timeout: 8000 },
  )
  await act(() => router.navigate('/account/profile'))
  await phone()
  expect(screen.queryByText('Password changed')).toBeNull()
}, 12_000)

it.each(['UPDATE_EMAIL', 'UPDATE_PASSWORD'] as const)(
  'says nothing after cancelling %s',
  async (action) => {
    await comeBack(action, 'cancelled')
    await phone()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByText(/changed$/)).toBeNull()
  },
)

it('says in plain words that it failed', async () => {
  await comeBack('UPDATE_PASSWORD', 'error')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Your password couldn’t be changed. You can try again.',
  )
})

it('shows a new email once it is confirmed, and the old one until then', async () => {
  vi.spyOn(userManager, 'signinRedirect').mockResolvedValue()
  const renew = vi
    .spyOn(userManager, 'signinSilent')
    .mockResolvedValue(testUser('newer'))
  await openProfile()
  await phone()
  expect(renew).not.toHaveBeenCalled()
  await press('Change your email')
  const lookAgain = () =>
    act(
      () =>
        void document.dispatchEvent(
          new Event('visibilitychange', { bubbles: true }),
        ),
    )
  lookAgain()
  await waitFor(() => expect(renew).toHaveBeenCalledTimes(1))
  expect(screen.getAllByText(account.email)).not.toHaveLength(0)

  const changed = testUser('newest')
  changed.profile.email = 'new@example.com'
  renew.mockResolvedValue(changed)
  mockGet(url, { ...account, email: 'new@example.com' })
  lookAgain()
  await waitFor(() =>
    expect(screen.getAllByText('new@example.com')).toHaveLength(2),
  )
  lookAgain()
  await waitFor(() => expect(renew).toHaveBeenCalledTimes(2))
})

it('says that Google works besides the password', async () => {
  await openProfile({ ...account, linkedProviders: ['keycloak', 'google'] })
  expect(await screen.findByText('You can sign in with it too')).toBeVisible()
  expect(
    screen.getByRole('button', { name: 'Change your password' }),
  ).toBeVisible()
})

it('says nothing of Google to people who don’t use it', async () => {
  await openProfile()
  await screen.findByRole('button', { name: 'Change your password' })
  expect(screen.queryByText('Google')).not.toBeInTheDocument()
})

it('offers no password to people who only use Google', async () => {
  await openProfile({ ...account, linkedProviders: ['google'] })
  expect(await screen.findByText(/^You sign in with Google/)).toHaveTextContent(
    'You have no password here: that one is with Google.',
  )
  expect(screen.queryByRole('button', { name: /^Change/ })).toBeNull()
})

const fill = async (label: string, text: string) => {
  await userEvent.clear(screen.getByLabelText(label))
  await userEvent.type(screen.getByLabelText(label), text)
}

it('adds the first place to get paid', async () => {
  mockGet(detailsUrl, [])
  const [, bank] = ownDetails
  const sent = mockPost(detailsUrl, bank!)
  await openApp('/account/getting-paid')
  const menu = within(
    await screen.findByRole('navigation', { name: 'Your account' }),
  )
  expect(await menu.findByText('Not added yet')).toBeVisible()
  await press('Add where you get paid')
  expect(
    screen.getByRole('heading', { name: 'Add where you get paid' }),
  ).toHaveFocus()
  expect(screen.getByLabelText('Number')).toHaveAccessibleDescription(
    /never a card number/,
  )
  await userEvent.click(screen.getByRole('radio', { name: 'Bank account' }))
  expect(screen.getByLabelText('Account number')).toHaveAccessibleDescription(
    /never a card number/,
  )
  await press('Save')
  expect(screen.getByLabelText('Bank, like Ecobank')).toHaveFocus()
  expect(sent).toEqual([])

  await fill('Bank, like Ecobank', ' Ecobank ')
  await fill('Account number', '1441/0001')
  await fill('Name on the account', 'Ama Owusu')
  await press('Save')
  expect(screen.getByLabelText('Account number')).toHaveAccessibleDescription(
    /^Use only letters, digits/,
  )
  await fill('Account number', '1441 0001 2345 67')
  mockGet(detailsUrl, [bank!])
  await press('Save')
  expect(await screen.findByText('Ecobank added')).toBeInTheDocument()
  expect(sent.map(({ body }) => body)).toEqual([
    {
      kind: 'BANK_ACCOUNT',
      service: 'Ecobank',
      number: '1441 0001 2345 67',
      accountName: 'Ama Owusu',
    },
  ])
  expect(screen.getByRole('button', { name: 'Add another' })).toBeVisible()
  expect(menu.getByText('Ecobank')).toBeVisible()
})

it('changes one, and asks before leaving that', async () => {
  const [momo] = ownDetails
  const changed = { ...momo!, number: '024 555 0199' }
  const sent = mockPut(`${detailsUrl}/{paymentDetailId}`, changed)
  await openApp('/account/getting-paid')
  await press('Edit MTN MoMo, 024 555 0134')
  await fill('Number', '024 555 0199')
  await press('Go back')
  await answer('Keep editing')
  mockGet(detailsUrl, [changed, ownDetails[1]!])
  await press('Save')
  expect(await screen.findByText('MTN MoMo saved')).toBeInTheDocument()
  expect(sent.map(({ path }) => path)).toEqual([`${detailsUrl}/${momo!.id}`])
  expect(screen.getByText('024 555 0199')).toBeVisible()
})

it('removes one after asking', async () => {
  const sent = mockDelete(`${detailsUrl}/{paymentDetailId}`, 'deleted')
  await openApp('/account/getting-paid')
  await press(/^Edit Ecobank/)
  await press('Remove')
  expect(sent).toEqual([])
  mockGet(detailsUrl, ownDetails.slice(0, 1))
  await answer('Remove')
  expect(await screen.findByText('Ecobank removed')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Edit Ecobank/ })).toBeNull()
  expect(sent).toHaveLength(1)
})

it('says that five are the most in place of the button', async () => {
  mockGet(
    detailsUrl,
    Array.from({ length: 5 }, (_, i) => ({ ...ownDetails[0]!, id: `${i}` })),
  )
  await openApp('/account/getting-paid')
  expect(
    await screen.findByText(/^You have 5, which is the most/),
  ).toBeVisible()
  expect(screen.queryByRole('button', { name: /^Add/ })).toBeNull()
})

it('keeps what was typed when another tab added the fifth', async () => {
  mockPost(detailsUrl, errors.paymentDetailsLimit)
  await openApp('/account/getting-paid')
  await press('Add another')
  await fill('Service, like MTN MoMo', 'Telecel Cash')
  await fill('Number', '020 555 0100')
  await fill('Name on the account', 'Ama Owusu')
  await press('Save')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'You already have 5, which is the most.',
  )
  expect(screen.getByLabelText('Number')).toHaveValue('020 555 0100')
})

it('offers another try when the list can’t be loaded', async () => {
  mockGetError(detailsUrl, errors.rateLimited)
  await openApp('/account/getting-paid')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t load where you get paid.',
  )
  mockGet(detailsUrl, ownDetails)
  await press('Try again')
  expect(await screen.findByText('1441 0001 2345 67')).toBeVisible()
})
