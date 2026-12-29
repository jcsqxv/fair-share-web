import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { hideAmounts } from '@/money/hidden'
import { useCounted } from './useCounted'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const count = (first: number, step = 100) => {
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(({ total }) => useCounted('flat', total, step), {
    wrapper,
    initialProps: { total: first },
  })
}
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms))

it('counts to a new balance in whole steps, and only then', () => {
  const { result, rerender } = count(20_000)
  expect(result.current).toBeUndefined()
  rerender({ total: 26_000 })
  expect(result.current).toBe(20_000)
  pass(300)
  expect(result.current).toBeGreaterThan(20_000)
  expect(result.current).toBeLessThan(26_000)
  expect(result.current! % 100).toBe(0)
  pass(500)
  expect(result.current).toBeUndefined()
})

it('starts at nothing when it goes the other way', () => {
  const { result, rerender } = count(5000)
  rerender({ total: -3000 })
  expect(result.current).toBe(0)
  pass(300)
  expect(result.current).toBeGreaterThan(0)
  expect(result.current).toBeLessThan(3000)
})

it('doesn’t count when nothing should move', () => {
  const { result, rerender } = count(5000)
  const query = window.matchMedia('(prefers-reduced-motion: reduce)')
  vi.spyOn(window, 'matchMedia').mockReturnValue(
    Object.assign(query, { matches: true }),
  )
  rerender({ total: 8000 })
  expect(result.current).toBeUndefined()
})

it('doesn’t count while amounts are hidden', () => {
  hideAmounts(true)
  const { result, rerender } = count(5000)
  rerender({ total: 8000 })
  expect(result.current).toBeUndefined()
})
