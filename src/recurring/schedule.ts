import type { components } from '@/api/schema'

type Schemas = components['schemas']
type Recurring = Schemas['RecurringExpenseDTO']
export type Frequency = Recurring['frequency']

/** Every month has it, which is why the API takes no later one. */
export const LAST_DAY = 28

/** The API counts in days of UTC, where it can already be tomorrow. */
export const todayInUtc = () => new Date().toISOString().slice(0, 10)

const move = (date: string, change: (day: Date) => void) => {
  const day = new Date(`${date}T00:00:00Z`)
  change(day)
  return day.toISOString().slice(0, 10)
}
const addDays = (date: string, days: number) =>
  move(date, (day) => day.setUTCDate(day.getUTCDate() + days))
const dayOf = (date: string) => Number(date.slice(8))
const onDay = (date: string, day: number) =>
  date.slice(0, 8) + String(day).padStart(2, '0')

type Schedule = Pick<
  Recurring,
  'frequency' | 'dayOfMonth' | 'startDate' | 'endDate'
>

/** The first date on or after `from`, by the API's rule. None after the end. */
export function dueFrom(
  { frequency, dayOfMonth, startDate, endDate }: Schedule,
  from: string,
): string | undefined {
  const first = from > startDate ? from : startDate
  let due: string
  if (frequency === 'WEEKLY') {
    const days = (Date.parse(first) - Date.parse(startDate)) / 86_400_000
    due = addDays(startDate, Math.ceil(days / 7) * 7)
  } else {
    due = onDay(first, dayOfMonth ?? LAST_DAY)
    if (due < first) {
      due = move(due, (day) => day.setUTCMonth(day.getUTCMonth() + 1))
    }
  }
  return endDate && due > endDate ? undefined : due
}

/** The next few dates of one that is on. */
export function nextDates(recurring: Recurring, count: number): string[] {
  const dates: string[] = []
  let next = recurring.nextDueDate ?? undefined
  while (next && dates.length < count) {
    dates.push(next)
    next = dueFrom(recurring, addDays(next, 1))
  }
  return dates
}

/** What to send for one that repeats from a date someone chose. */
export function scheduleFrom(
  frequency: Frequency,
  date: string,
): Omit<Schedule, 'endDate'> {
  if (frequency === 'WEEKLY') {
    return { frequency, dayOfMonth: null, startDate: date }
  }
  const dayOfMonth = Math.min(dayOf(date), LAST_DAY)
  // The 28th of the same month, unless that has passed.
  const moved = onDay(date, dayOfMonth)
  return {
    frequency,
    dayOfMonth,
    startDate: moved < todayInUtc() ? date : moved,
  }
}

const weekday = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  timeZone: 'UTC',
})
const ordinals = new Intl.PluralRules('en-GB', { type: 'ordinal' })
const endings: Partial<Record<Intl.LDMLPluralRule, string>> = {
  one: 'st',
  two: 'nd',
  few: 'rd',
}

/** "Every Thursday" or "Every month on the 1st", given one of its dates. */
export function describeSchedule(frequency: Frequency, date: string): string {
  if (frequency === 'WEEKLY') {
    return `Every ${weekday.format(new Date(`${date}T00:00:00Z`))}`
  }
  const day = Math.min(dayOf(date), LAST_DAY)
  return `Every month on the ${day}${endings[ordinals.select(day)] ?? 'th'}`
}

/** The same for one that exists. */
export const describeRepeats = ({
  frequency,
  dayOfMonth,
  startDate,
}: Schedule) =>
  describeSchedule(
    frequency,
    dayOfMonth ? onDay(startDate, dayOfMonth) : startDate,
  )
