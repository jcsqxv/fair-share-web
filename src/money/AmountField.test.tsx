import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'

import { AmountField } from './AmountField'

function Form({ currency, error }: { currency: string; error?: string }) {
  const [value, setValue] = useState('')
  return (
    <AmountField
      value={value}
      onValueChange={setValue}
      currency={currency}
      error={error}
    />
  )
}

it('points out a mistake on leaving the field, not while typing', async () => {
  render(<Form currency="GHS" />)
  const input = screen.getByRole('textbox', { name: 'Amount' })

  await userEvent.type(input, '12.505')
  expect(input).toBeValid()

  await userEvent.tab()
  expect(input).toBeInvalid()
  expect(input).toHaveAccessibleDescription('GHS has at most 2 decimals')

  await userEvent.type(input, '{Backspace}')
  await userEvent.tab()
  expect(input).toHaveValue('12.50')
  expect(input).toBeValid()
})

it('checks again when the currency changes', async () => {
  const { rerender } = render(<Form currency="GHS" />)
  const input = screen.getByRole('textbox', { name: 'Amount' })
  await userEvent.type(input, '12.50')
  await userEvent.tab()
  expect(input).toBeValid()

  rerender(<Form currency="JPY" />)
  expect(input).toHaveAccessibleDescription('JPY has no decimals')
})

it('leaves an empty field alone until the form complains', async () => {
  const { rerender } = render(<Form currency="GHS" />)
  const input = screen.getByRole('textbox', { name: 'Amount' })
  await userEvent.click(input)
  await userEvent.tab()
  expect(input).toBeValid()

  rerender(<Form currency="GHS" error="Enter an amount" />)
  expect(input).toHaveAccessibleDescription('Enter an amount')
})
