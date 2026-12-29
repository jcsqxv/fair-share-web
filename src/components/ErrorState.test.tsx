import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'

import { apiError, errors } from '@/test/errors'
import { ErrorState } from './ErrorState'

afterEach(() => vi.useRealTimers())

const show = (error: Error, { isInside = false } = {}) => {
  const onRetry = vi.fn<() => void>()
  const ui = (shown: Error) => (
    <MemoryRouter>
      <ErrorState
        error={shown}
        what="your groups"
        onRetry={onRetry}
        isInside={isInside}
      />
    </MemoryRouter>
  )
  const { rerender, container } = render(ui(error))
  return {
    onRetry,
    change: (next: Error) => rerender(ui(next)),
    blocks: () => container.querySelector('[aria-hidden="true"].grid'),
  }
}

it('offers another try when the network fails', () => {
  const { onRetry } = show(new TypeError('Failed to fetch'))
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Couldn’t load your groupsCheck your connection, then try again.',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(onRetry).toHaveBeenCalledOnce()
})

it.each([
  [errors.accessDenied, 'You’re not in this group'],
  [errors.notFound, 'We couldn’t find that'],
])('leads back to the groups after $code', (error, title) => {
  show(apiError(error))
  expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute(
    'href',
    '/',
  )
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('holds the retry button for as long as a 429 asks', () => {
  vi.useFakeTimers()
  const { onRetry, change } = show(apiError(errors.rateLimited))
  expect(screen.getByRole('alert')).toHaveTextContent(
    'You can try again in 12 seconds.',
  )
  expect(screen.getByRole('button')).toBeDisabled()

  act(() => vi.advanceTimersByTime(5000))
  expect(
    screen.getByRole('button', { name: 'Try again in 7 s' }),
  ).toBeDisabled()

  act(() => vi.advanceTimersByTime(7000))
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(onRetry).toHaveBeenCalledOnce()

  // Refused again, for just as long.
  change(apiError(errors.rateLimited))
  expect(
    screen.getByRole('button', { name: 'Try again in 12 s' }),
  ).toBeDisabled()
})

it('does not show what the server said about its own failure', () => {
  show(apiError({ ...errors.unavailable, message: 'NullPointerException' }))
  expect(screen.getByRole('alert')).not.toHaveTextContent('NullPointer')
  expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled()
})

it('gives the reference of the API’s own failure, and of each new one', () => {
  const { change } = show(apiError(errors.serverError))
  expect(screen.getByText('7KQ2-MX9D')).toBeInTheDocument()

  change(apiError({ ...errors.serverError, reference: 'B4TN-6WQE' }))
  expect(screen.getByText('B4TN-6WQE')).toBeInTheDocument()
  expect(screen.queryByText('7KQ2-MX9D')).not.toBeInTheDocument()

  change(new TypeError('Failed to fetch'))
  expect(screen.queryByText(/Reference/)).not.toBeInTheDocument()
})

it.each([
  ['a lost connection', new TypeError('Failed to fetch'), 'bg-problem'],
  ['a group one isn’t in', apiError(errors.accessDenied), 'bg-you'],
])('puts blocks beside %s, unseen by screen readers', (_, error, fill) => {
  const { blocks } = show(error)
  expect(blocks()).toHaveAttribute('aria-hidden', 'true')
  expect(blocks()!.querySelector(`.${fill}`)).not.toBeNull()
})

it('has no blocks inside a page', () => {
  const { blocks } = show(new TypeError('Failed to fetch'), { isInside: true })
  expect(blocks()).toBeNull()
})
