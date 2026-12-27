import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import { group, inviteLink } from '@/test/data'
import { errors } from '@/test/errors'
import { mockGet, mockPatch, mockPost } from '@/test/mockApi'
import { mockGroup } from '@/test/mockGroup'
import { openApp } from '@/test/openApp'

const url = '/api/v1/groups/{groupId}'
const people = `/groups/${group.id}/people`

beforeEach(mockGroup)

const press = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name }))
/** After it, as user-event has a clipboard of its own. */
const clipboard = (write: (text: string) => Promise<void>) =>
  vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(write)

it('makes a link for the chosen time, then offers to copy it', async () => {
  userEvent.setup()
  const copied = clipboard(() => Promise.resolve())
  const link = { ...inviteLink, duration: 'ONE_DAY' as const, useCount: 0 }
  const sent = mockPost(`${url}/invites/activate`, link)
  await openApp(people)
  await userEvent.click(await screen.findByRole('radio', { name: '1 day' }))
  mockGet(`${url}/invites`, { links: [link] })
  await press('Make a 1-day link')
  expect(await screen.findByText('Link ready to copy')).toBeInTheDocument()
  expect(sent.map(({ body }) => body)).toEqual([{ duration: 'ONE_DAY' }])
  expect(await screen.findByText(/Not used yet$/)).toBeInTheDocument()

  const [copy] = await screen.findAllByRole('button', {
    name: 'Copy the 1-day link',
  })
  await userEvent.click(copy!)
  const outcome = await screen.findByText('Link copied')
  expect(outcome.closest('[role=status]')).toBeInTheDocument()
  expect(copied).toHaveBeenCalledWith(link.url)
})

it('shows the link when the browser won’t copy it', async () => {
  userEvent.setup()
  clipboard(() => Promise.reject(new Error('refused')))
  mockGet(`${url}/invites`, { links: [inviteLink] })
  await openApp(people)
  const [copy] = await screen.findAllByRole('button', {
    name: 'Copy the 7-day link',
  })
  await userEvent.click(copy!)
  expect(await screen.findByText(inviteLink.url)).toBeInTheDocument()
})

it('turns a link off after saying it can’t be brought back', async () => {
  mockGet(`${url}/invites`, { links: [inviteLink] })
  const sent = mockPost(`${url}/invites/deactivate`, inviteLink)
  await openApp(people)
  expect(await screen.findByText(/Used 2 times$/)).toBeInTheDocument()
  await press('Turn off the 7-day link')
  expect(await screen.findByRole('alertdialog')).toHaveTextContent(
    /can’t be brought back.*a different address/,
  )
  expect(sent).toEqual([])
  mockGet(`${url}/invites`, { links: [] })
  await press('Turn off')
  expect(
    await screen.findByText('That link has stopped working'),
  ).toBeInTheDocument()
  expect(sent.map(({ body }) => body)).toEqual([{ duration: 'SEVEN_DAYS' }])
  await waitFor(() =>
    expect(screen.queryByText('Working links')).not.toBeInTheDocument(),
  )
})

it('switches approving people first', async () => {
  const on = { ...group, joinApprovalRequired: true }
  const sent = mockPatch(url, on)
  await openApp(people)
  const box = await screen.findByRole('checkbox', {
    name: 'Approve people before they join',
  })
  expect(box).not.toBeChecked()
  mockGet(url, on)
  await userEvent.click(box)
  expect(await screen.findByText('You let each person in')).toBeInTheDocument()
  await waitFor(() =>
    expect(sent.map(({ body }) => body)).toEqual([
      { joinApprovalRequired: true },
    ]),
  )
  expect(box).toBeChecked()
})

it('puts the choice back when it can’t be saved', async () => {
  mockPatch(url, errors.archived)
  await openApp(people)
  const box = await screen.findByRole('checkbox', {
    name: 'Approve people before they join',
  })
  await userEvent.click(box)
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('This group has been archived')
  expect(alert).not.toHaveTextContent('ID')
  expect(box).not.toBeChecked()
})

it('only turns links off in an archived group', async () => {
  mockGet(url, { ...group, status: 'ARCHIVED' })
  mockGet(`${url}/invites`, { links: [inviteLink] })
  await openApp(people)
  expect(
    await screen.findByRole('button', { name: 'Turn off the 7-day link' }),
  ).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^(Copy|Make)/ })).toBeNull()
  expect(screen.queryByRole('checkbox')).toBeNull()
})
