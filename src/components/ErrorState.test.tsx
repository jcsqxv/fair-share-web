import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'

import { apiError } from '@/test/errors'
import { ErrorState } from './ErrorState'

afterEach(() => vi.useRealTimers())

const show = (error: Error, onRetry = vi.fn<() => void>()) => {
  const ui = (shown: Error) => (
    <MemoryRouter>
      <ErrorState error={shown} what="your groups" onRetry={onRetry} />
    </MemoryRouter>
  )
  const { rerender } = render(ui(error))
  return { onRetry, change: (next: Error) => rerender(ui(next)) }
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
  [403, 'ACCESS_DENIED', 'You’re not in this group'],
  [404, 'NOT_FOUND', 'We couldn’t find that'],
])('leads back to the groups after a %i', (status, code, title) => {
  show(apiError(status, code))
  expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: 'Go to your groups' }),
  ).toHaveAttribute('href', '/')
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('holds the retry button for as long as a 429 asks', () => {
  vi.useFakeTimers()
  const { onRetry, change } = show(
    apiError(429, 'RATE_LIMITED', { retryAfter: 12 }),
  )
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
  change(apiError(429, 'RATE_LIMITED', { retryAfter: 12 }))
  expect(
    screen.getByRole('button', { name: 'Try again in 12 s' }),
  ).toBeDisabled()
})

it('does not show what the server said about its own failure', () => {
  show(apiError(500, 'INTERNAL_ERROR', { message: 'NullPointerException' }))
  expect(screen.getByRole('alert')).not.toHaveTextContent('NullPointer')
  expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled()
})
