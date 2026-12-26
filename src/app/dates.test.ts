import { afterEach, describe, expect, it, vi } from 'vitest'

import { formatDate, formatDateTime, formatDay, today } from './dates'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe.each([
  ['Pacific/Kiritimati', '27 Dec 2026, 01:30', '2026-12-27'],
  ['UTC', '26 Dec 2026, 11:30', '2026-12-26'],
  ['Pacific/Pago_Pago', '26 Dec 2026, 00:30', '2026-12-26'],
  ['America/Los_Angeles', '26 Dec 2026, 03:30', '2026-12-26'],
])('in %s', (zone, moment, date) => {
  it('keeps a calendar date, and moves a moment to local time', () => {
    vi.stubEnv('TZ', zone)
    expect(formatDate('2026-12-26')).toBe('26 Dec 2026')
    expect(formatDateTime('2026-12-26T11:30:00Z')).toBe(moment)

    vi.useFakeTimers({ now: new Date('2026-12-26T11:30:00Z') })
    expect(today()).toBe(date)
  })
})

it.each([
  ['2026-12-26T00:10:00Z', 'today'],
  ['2026-12-25T23:50:00Z', '25 Dec'],
  ['2025-12-26T12:00:00Z', '26 Dec 2025'],
])('shortens the day of %s to %j', (instant, text) => {
  vi.stubEnv('TZ', 'UTC')
  vi.useFakeTimers({ now: new Date('2026-12-26T11:30:00Z') })
  expect(formatDay(instant)).toBe(text)
})
