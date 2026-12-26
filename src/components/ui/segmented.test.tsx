import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'

import { Segmented } from './segmented'

const options = [
  { value: 'EQUAL', label: 'Equally' },
  { value: 'EXACT', label: 'Exact amounts' },
] as const

function Split() {
  const [value, setValue] = useState<'EQUAL' | 'EXACT'>('EQUAL')
  return (
    <Segmented
      legend="How is it split?"
      options={options}
      value={value}
      onValueChange={setValue}
    />
  )
}

it('changes the choice with the keyboard', async () => {
  const user = userEvent.setup()
  render(<Split />)
  expect(
    screen.getByRole('group', { name: 'How is it split?' }),
  ).toBeInTheDocument()

  await user.tab()
  expect(screen.getByRole('radio', { name: 'Equally' })).toHaveFocus()
  await user.keyboard('{ArrowRight}')

  expect(screen.getByRole('radio', { name: 'Exact amounts' })).toBeChecked()
  expect(screen.getByRole('radio', { name: 'Equally' })).not.toBeChecked()
})
