import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import { Field } from './field'
import { Input } from './input'

it('reads the error and the help out with the control', () => {
  render(
    <Field label="Amount" help="In cedi" error="Enter an amount above 0">
      {(control) => <Input {...control} />}
    </Field>,
  )
  const input = screen.getByRole('textbox', { name: 'Amount' })
  expect(input).toBeInvalid()
  expect(input).toHaveAccessibleDescription('Enter an amount above 0 In cedi')
})

it('describes nothing when there is no help or error', () => {
  render(<Field label="Title">{(control) => <Input {...control} />}</Field>)
  const input = screen.getByRole('textbox', { name: 'Title' })
  expect(input).toBeValid()
  expect(input).not.toHaveAttribute('aria-describedby')
})

it('says when a field is optional', () => {
  render(
    <Field label="Category" optional>
      {(control) => <Input {...control} />}
    </Field>,
  )
  expect(
    screen.getByRole('textbox', { name: 'Category (optional)' }),
  ).toBeInTheDocument()
})
