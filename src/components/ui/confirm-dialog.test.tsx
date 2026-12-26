import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { Button } from './button'
import { ConfirmDialog } from './confirm-dialog'

function open() {
  const onConfirm = vi.fn<() => void>()
  render(
    <ConfirmDialog
      trigger={<Button>Delete</Button>}
      title="Delete Groceries?"
      description="Everyone’s balance changes."
      confirmLabel="Delete expense"
      destructive
      onConfirm={onConfirm}
    />,
  )
  return onConfirm
}

it('starts on Cancel, and Escape closes it without confirming', async () => {
  const user = userEvent.setup()
  const onConfirm = open()
  await user.tab()
  await user.keyboard('{Enter}')

  expect(
    screen.getByRole('alertdialog', { name: 'Delete Groceries?' }),
  ).toHaveAccessibleDescription('Everyone’s balance changes.')
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()

  await user.keyboard('{Escape}')
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus()
  expect(onConfirm).not.toHaveBeenCalled()
})

it('confirms once with the keyboard and closes', async () => {
  const user = userEvent.setup()
  const onConfirm = open()
  await user.tab()
  await user.keyboard('{Enter}')
  await user.tab()
  await user.keyboard('{Enter}')

  expect(onConfirm).toHaveBeenCalledOnce()
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
})
