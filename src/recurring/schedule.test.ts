import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { recurring } from '@/test/data'
import { describeSchedule, dueFrom, nextDates, scheduleFrom } from './schedule'

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date('2026-12-26T12:00:00Z'),
    toFake: ['Date'],
  })
})
afterEach(() => {
  vi.useRealTimers()
})

const weekly = {
  frequency: 'WEEKLY',
  dayOfMonth: null,
  startDate: '2026-12-24',
  endDate: null,
} as const
const monthly = {
  frequency: 'MONTHLY',
  dayOfMonth: 28,
  startDate: '2026-12-30',
  endDate: null,
} as const

it.each([
  [weekly, '2026-12-01', '2026-12-24'],
  [weekly, '2026-12-24', '2026-12-24'],
  [weekly, '2026-12-25', '2026-12-31'],
  [weekly, '2027-01-01', '2027-01-07'],
  [monthly, '2026-12-01', '2027-01-28'],
  [monthly, '2027-01-29', '2027-02-28'],
  [{ ...monthly, endDate: '2027-01-27' }, '2026-12-01', undefined],
])('finds the first date of %j from %s', (schedule, from, due) => {
  expect(dueFrom(schedule, from)).toBe(due)
})

it('lists the next dates, up to the last', () => {
  expect(nextDates(recurring, 3)).toEqual([
    '2027-01-01',
    '2027-02-01',
    '2027-03-01',
  ])
  expect(nextDates({ ...recurring, endDate: '2027-02-01' }, 3)).toHaveLength(2)
  expect(nextDates({ ...recurring, nextDueDate: null }, 3)).toEqual([])
})

describe('repeating from a date', () => {
  it('goes by the weekday every week', () => {
    expect(scheduleFrom('WEEKLY', '2026-12-31')).toEqual({
      frequency: 'WEEKLY',
      dayOfMonth: null,
      startDate: '2026-12-31',
    })
  })

  it('uses the 28th for a later day', () => {
    expect(scheduleFrom('MONTHLY', '2026-12-31')).toMatchObject({
      dayOfMonth: 28,
      startDate: '2026-12-28',
    })
  })

  it('doesn’t start before today, which the API refuses', () => {
    vi.setSystemTime('2026-12-30T12:00:00Z')
    const schedule = scheduleFrom('MONTHLY', '2026-12-31')
    expect(schedule).toMatchObject({ dayOfMonth: 28, startDate: '2026-12-31' })
    expect(dueFrom({ ...schedule, endDate: null }, '2026-12-30')).toBe(
      '2027-01-28',
    )
  })
})

it.each([
  ['WEEKLY', '2026-12-31', 'Every Thursday'],
  ['MONTHLY', '2027-01-01', 'Every month on the 1st'],
  ['MONTHLY', '2027-01-02', 'Every month on the 2nd'],
  ['MONTHLY', '2027-01-11', 'Every month on the 11th'],
  ['MONTHLY', '2027-01-23', 'Every month on the 23rd'],
  ['MONTHLY', '2027-01-31', 'Every month on the 28th'],
] as const)('says when %s from %s is', (frequency, date, words) => {
  expect(describeSchedule(frequency, date)).toBe(words)
})
