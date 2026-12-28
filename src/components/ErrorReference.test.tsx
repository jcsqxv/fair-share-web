import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { apiError, errors } from '@/test/errors'
import { ErrorReference } from './ErrorReference'

const show = () =>
  render(<ErrorReference error={apiError(errors.serverError)} />)
const copy = () =>
  userEvent.click(screen.getByRole('button', { name: 'Copy the reference' }))

/** After the user is set up, which has a clipboard of its own. */
const clipboard = (write: (text: string) => Promise<void>) =>
  vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(write)

it('copies the reference, and says so', async () => {
  show()
  const user = userEvent.setup()
  const copied = clipboard(() => Promise.resolve())
  await user.click(screen.getByRole('button', { name: 'Copy the reference' }))

  expect(copied).toHaveBeenCalledWith('7KQ2-MX9D')
  expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
  expect(screen.getByText('Reference copied')).toBeInTheDocument()
})

it('says to copy it by hand when the browser won’t', async () => {
  show()
  const user = userEvent.setup()
  clipboard(() => Promise.reject(new Error('refused')))
  await user.click(screen.getByRole('button', { name: 'Copy the reference' }))

  expect(screen.getByText(/Copy it yourself/)).toBeInTheDocument()
})

it('is read out letter by letter, in its two halves', () => {
  show()
  expect(screen.getByText('Reference: 7 K Q 2, M X 9 D')).toBeInTheDocument()
})

it('doesn’t send the form it is in', async () => {
  const submit = vi.fn()
  render(
    <form onSubmit={submit}>
      <ErrorReference error={apiError(errors.serverError)} />
    </form>,
  )
  await copy()
  expect(submit).not.toHaveBeenCalled()
})

it.each([
  ['there was no answer', new TypeError('Failed to fetch')],
  ['the answer had none', apiError(errors.unavailable)],
  ['the fault isn’t the API’s', apiError(errors.accessDenied)],
])('shows nothing when %s', (_, error) => {
  const { container } = render(<ErrorReference error={error} />)
  expect(container).toBeEmptyDOMElement()
})
