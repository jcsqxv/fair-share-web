import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import {
  account,
  ama,
  balancesOf,
  debt,
  esi,
  flatBalances,
  groceries,
  group,
  kofi,
  pageOf,
  payment,
  taxi,
} from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockGetError } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const home = `/groups/${group.id}`
const origin = window.location.origin
const about = `Groceries, GHS 300.00, in Flat 4B. Ama paid. See your share on FairShare: ${origin}${home}/expenses/groceries`
const asking = `Hi Esi, you owe me GHS 90.00 in Flat 4B. You can see it and pay me back here: ${origin}${home}/settle?to=${ama.userId}`

const groupUrl = '/api/v1/groups/{groupId}'
const expenseUrl = '/api/v1/groups/{groupId}/expenses/{expenseId}'
const balancesUrl = '/api/v1/groups/{groupId}/balances'
const paymentsUrl = '/api/v1/groups/{groupId}/settlements'

beforeEach(() => mockGroup())
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'share')
  Reflect.deleteProperty(navigator, 'canShare')
})

const openExpense = async (expense = groceries) => {
  mockGet(expenseUrl, expense)
  await openApp(`${home}/expenses/${expense.id}`)
  await screen.findByRole('heading', { level: 1, name: expense.title })
}
const share = () => screen.findByRole('button', { name: 'Share' })
const ask = () => screen.findByRole('button', { name: /Ask Esi to pay$/ })
const openBalances = async (balances = flatBalances) => {
  mockGet(balancesUrl, balances)
  await openApp(`${home}/balances`)
  await screen.findByRole('region', { name: 'To settle' })
}
const dialog = async (name: string) =>
  within(await screen.findByRole('dialog', { name }))

/** A phone, whose share menu ends as told. */
function onPhone(share: () => Promise<void>, canShare = true, coarse = true) {
  const { matchMedia } = window
  vi.stubGlobal('matchMedia', (media: string) =>
    media === '(pointer: coarse)'
      ? { matches: coarse }
      : matchMedia.call(window, media),
  )
  const shared = vi.fn<(data: ShareData) => Promise<void>>(share)
  Object.assign(navigator, { share: shared, canShare: () => canShare })
  return shared
}

it('shows what is sent about an expense, and copies it', async () => {
  const user = userEvent.setup()
  const copied = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  await openExpense()
  await user.click(await share())
  const shown = await dialog('Share “Groceries”')
  expect(shown.getByText(/^Groceries, GHS/)).toHaveTextContent(about)
  expect(
    shown.getByText(
      'Only members of Flat 4B can open the link. Shares of the others aren’t in the message.',
    ),
  ).toBeVisible()
  await user.click(shown.getByRole('button', { name: 'Copy message' }))
  expect(copied).toHaveBeenCalledExactlyOnceWith(about)
  expect(await shown.findByText('Message copied')).toHaveAttribute(
    'aria-live',
    'polite',
  )

  await user.click(shown.getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(await share()).toHaveFocus()
})

it('selects the message when it can’t be copied', async () => {
  const user = userEvent.setup()
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('no'))
  await openExpense()
  await user.click(await share())
  const shown = await dialog('Share “Groceries”')
  await user.click(shown.getByRole('button', { name: 'Copy message' }))
  expect(
    await shown.findByText('Couldn’t copy it. Copy the message yourself.'),
  ).toBeVisible()
  expect(getSelection()?.toString()).toBe(about)
})

it('opens WhatsApp to choose a chat for an expense', async () => {
  await openExpense()
  await userEvent.click(await share())
  const link = (await dialog('Share “Groceries”')).getByRole('link', {
    name: 'Open WhatsApp, opens a new tab',
  })
  expect(link).toHaveAttribute(
    'href',
    `https://wa.me/?text=${encodeURIComponent(about)}`,
  )
  expect(link).toHaveAttribute('target', '_blank')
  expect(link).toHaveAttribute('rel', 'noopener noreferrer')
})

it.each([
  ['her number', '+233 20 555 0178', '233205550178'],
  ['no number', null, ''],
])('asks someone who shows %s', async (_, phoneNumber, digits) => {
  mockGet('/api/v1/groups/{groupId}/members', [
    ama,
    kofi,
    { ...esi, phoneNumber },
  ])
  await openBalances()
  const button = await ask()
  expect(button).toHaveTextContent(/^Esi owes you GHS 90 Ask/)

  await userEvent.click(button)
  const shown = await dialog('Ask Esi to pay')
  expect(shown.getByText(/^Hi Esi/)).toHaveTextContent(asking)
  expect(
    shown.getByText(
      'You send it yourself. FairShare doesn’t message anyone for you.',
    ),
  ).toBeVisible()
  expect(shown.getByRole('link', { name: /^Open WhatsApp/ })).toHaveAttribute(
    'href',
    `https://wa.me/${digits}?text=${encodeURIComponent(asking)}`,
  )
})

it('opens a phone’s own share menu at once', async () => {
  const shared = onPhone(() => Promise.resolve())
  await openExpense()
  await userEvent.click(await share())
  expect(shared).toHaveBeenCalledExactlyOnceWith({ text: about })
  expect(screen.queryByRole('dialog')).toBeNull()
})

it.each(['AbortError', 'InvalidStateError'])(
  'says nothing when the share menu ends with %s',
  async (name) => {
    const shared = onPhone(() => Promise.reject(new DOMException('', name)))
    await openExpense()
    await userEvent.click(await share())
    expect(shared).toHaveBeenCalledOnce()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  },
)

it('has the dialog when the share menu doesn’t open', async () => {
  onPhone(() => Promise.reject(new DOMException('', 'NotAllowedError')))
  await openExpense()
  await userEvent.click(await share())
  await dialog('Share “Groceries”')
})

it.each([
  ['a phone that can’t share it', false, true],
  ['a computer that could', true, false],
])('has the dialog on %s', async (_, canShare, coarse) => {
  const shared = onPhone(() => Promise.resolve(), canShare, coarse)
  await openExpense()
  await userEvent.click(await share())
  await dialog('Share “Groceries”')
  expect(shared).not.toHaveBeenCalled()
})

it('lets every member share an expense, also in an archived group', async () => {
  mockGet(groupUrl, {
    ...group,
    status: 'ARCHIVED',
    activeMembers: [{ ...ama, role: 'MEMBER' }, kofi, esi],
  })
  await openExpense(taxi)
  expect(await share()).toBeVisible()
  expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull()
})

it('has Share before Edit and Delete, and not once it’s deleted', async () => {
  await openExpense()
  const button = await share()
  expect(
    [...button.parentElement!.children].map((one) => one.textContent),
  ).toEqual(['Share', 'Edit', 'Delete'])
})

it('doesn’t share a deleted expense', async () => {
  await openExpense({ ...groceries, deleted: true })
  expect(await screen.findByRole('button', { name: 'Put back' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Share' })).toBeNull()
})

it('uses full names where first names are shared', async () => {
  const other = { ...esi, displayName: 'Ama Boateng' }
  mockGet(groupUrl, { ...group, activeMembers: [ama, kofi, other] })
  mockGet('/api/v1/groups/{groupId}/members', [ama, kofi, other])
  await openExpense()
  await userEvent.click(await share())
  const shown = await dialog('Share “Groceries”')
  expect(shown.getByText(/^Groceries, GHS/)).toHaveTextContent(
    `in Flat 4B. ${account.displayName} paid.`,
  )
})

it.each([
  ['a payment from them is open', [payment(esi, ama)]],
  ['one didn’t arrive', [payment(esi, ama, { status: 'DISPUTED' })]],
  ['one to them is open', [payment(ama, esi)]],
])('doesn’t ask while %s', async (_, payments) => {
  mockGet(paymentsUrl, pageOf(payments))
  await openBalances()
  // Known once Kofi can be asked.
  await screen.findByRole('button', { name: /Ask Kofi to pay$/ })
  expect(screen.queryByRole('button', { name: /Ask Esi/ })).toBeNull()
})

it('asks only for what is owed to the person', async () => {
  await openBalances(balancesOf([debt(kofi, ama, 5000), debt(esi, kofi, 1000)]))
  await screen.findByRole('button', { name: /Ask Kofi to pay$/ })
  expect(screen.getAllByRole('button', { name: /\bAsk\b/ })).toHaveLength(1)
})

it('asks nobody before it’s known what was paid', async () => {
  mockGetError(paymentsUrl, errors.rateLimited)
  await openBalances()
  await screen.findByText(/Couldn’t check what is already paid/)
  expect(screen.queryByRole('button', { name: /\bAsk\b/ })).toBeNull()
})

it('asks nobody in an archived group', async () => {
  mockGet(groupUrl, { ...group, status: 'ARCHIVED' })
  await openBalances()
  await screen.findByText('Esi owes you')
  expect(screen.queryByRole('button', { name: /\bAsk\b/ })).toBeNull()
})
