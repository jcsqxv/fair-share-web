import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  formatDate,
  formatDateTime,
  formatDay,
  nameDate,
  timeAgo,
  today,
} from './dates'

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

it.each([
  ['2026-12-28', '28 December'],
  ['2026-12-27', 'Today'],
  ['2026-12-26', 'Yesterday'],
  ['2026-12-25', '25 December'],
  ['2025-12-27', '27 December 2025'],
])('names the date %s as %j', (date, text) => {
  // Already the 27th here, and still the 26th in UTC.
  vi.stubEnv('TZ', 'Pacific/Kiritimati')
  vi.useFakeTimers({ now: new Date('2026-12-26T11:30:00Z') })
  expect(nameDate(date)).toBe(text)
})

it('names yesterday across a new year', () => {
  vi.stubEnv('TZ', 'UTC')
  vi.useFakeTimers({ now: new Date('2027-01-01T11:30:00Z') })
  expect(nameDate('2026-12-31')).toBe('Yesterday')
})

it.each([
  ['2026-12-26T11:29:40Z', 'just now'],
  // A clock that is a little behind.
  ['2026-12-26T11:31:00Z', 'just now'],
  ['2026-12-26T11:29:00Z', '1 minute ago'],
  ['2026-12-26T09:00:00Z', '2 hours ago'],
  ['2026-12-25T11:30:00Z', '1 day ago'],
  ['2026-12-20T09:00:00Z', '6 days ago'],
])('says how long %s is past: %s', (instant, text) => {
  vi.useFakeTimers({ now: new Date('2026-12-26T11:30:00Z') })
  expect(timeAgo(instant)).toBe(text)
})
