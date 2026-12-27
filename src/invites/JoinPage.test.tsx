import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'

import { invite } from '@/test/data'
import { mockGet } from '@/test/mockApi'
import { openApp } from '@/test/openApp'

const field = () => screen.findByRole('textbox', { name: 'Invite link' })
const problem = 'That isn’t a FairShare invite link'

it('opens what a pasted link is for', async () => {
  mockGet('/api/v1/invites/{code}', invite)
  const router = await openApp('/join')
  await userEvent.click(await field())
  await userEvent.paste(`${window.location.origin}/join/aB3_x-9`)
  expect(screen.queryByText(problem)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(
    await screen.findByRole('heading', { name: 'Sunday football' }),
  ).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/join/aB3_x-9')
})

it('says at once when what was pasted is something else', async () => {
  await openApp('/join')
  await userEvent.click(await field())
  await userEvent.paste('https://example.test/join/aB3_x-9')
  expect(await screen.findByText(problem)).toBeInTheDocument()
  expect(await field()).toHaveAttribute('aria-invalid', 'true')
})

it('waits for the button while someone types', async () => {
  await openApp('/join')
  await userEvent.type(await field(), 'fairshare')
  expect(screen.queryByText(problem)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(await screen.findByText(problem)).toBeInTheDocument()
  expect(await field()).toHaveFocus()
})

it('asks for a link when there is none', async () => {
  await openApp('/join')
  await field()
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(await screen.findByText('Paste an invite link')).toBeInTheDocument()
})
