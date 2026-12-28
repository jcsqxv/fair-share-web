import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'

import { Checkbox } from './checkbox'

it('is named by its label, described by its text and toggled by key', async () => {
  const user = userEvent.setup()
  render(<Checkbox label="Reminders" description="Once a week" />)
  const box = screen.getByRole('checkbox', { name: 'Reminders' })
  expect(box).toHaveAccessibleDescription('Once a week')

  await user.tab()
  await user.keyboard(' ')
  expect(box).toBeChecked()
})
