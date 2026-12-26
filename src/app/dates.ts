const day = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

/**
 * A calendar date from the API, such as "2026-12-26", as "26 Dec 2026". It has
 * no time zone, so it is the same day everywhere.
 */
export function formatDate(date: string): string {
  return day.format(new Date(`${date}T00:00:00Z`))
}

/** A moment from the API, as "26 Dec 2026, 14:05" in the person's own time. */
export function formatDateTime(instant: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(instant))
}

/** The day of a moment, in as few words as it takes: "today" or "21 Dec". */
export function formatDay(instant: string): string {
  const then = new Date(instant)
  const now = new Date()
  if (then.toDateString() === now.toDateString()) return 'today'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: then.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  }).format(then)
}

/** Today where the person is, as the API and date fields write it. */
export function today(): string {
  const now = new Date()
  // Not toISOString, which gives the date in UTC.
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-')
}
