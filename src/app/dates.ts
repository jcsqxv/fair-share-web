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
  return toDateText(new Date())
}

/** A calendar date as a heading: "Today", "Yesterday" or "1 December". */
export function nameDate(date: string): string {
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (date === today()) return 'Today'
  if (date === toDateText(yesterday)) return 'Yesterday'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: date.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`))
}

/** The day of a moment, where the person is, as a heading. */
export function nameDay(instant: string): string {
  return nameDate(toDateText(new Date(instant)))
}

/** A moment, where the person is: "Today, 11:20" or "1 December, 14:05". */
export function nameMoment(instant: string): string {
  return `${nameDay(instant)}, ${timeOf(instant)}`
}

/** A calendar date inside a sentence: "today", "yesterday" or "1 December". */
export function dateInText(date: string): string {
  const name = nameDate(date)
  return /^\d/.test(name) ? name : name.toLowerCase()
}

/** A calendar date, after what happens then: "today" or "on 1 December". */
export function onDate(date: string): string {
  const name = dateInText(date)
  return /^\d/.test(name) ? `on ${name}` : name
}

/** The day of a moment, after what happened then: "today" or "on 1 December". */
export function dayInText(instant: string): string {
  return onDate(toDateText(new Date(instant)))
}

/** The day of a moment, in a list: "Yesterday", or "yesterday" after a group. */
export function dayInList(instant: string, isFirst: boolean): string {
  return isFirst ? nameDay(instant) : dateInText(toDateText(new Date(instant)))
}

/** A moment inside a sentence: "today at 20:00" or "on 2 January at 09:15". */
export function momentInText(instant: string): string {
  return `${dayInText(instant)} at ${timeOf(instant)}`
}

const timeOf = (instant: string) =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(instant))

// Not toISOString, which gives the date in UTC.
const toDateText = (moment: Date) =>
  [moment.getFullYear(), moment.getMonth() + 1, moment.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-')

const ago = new Intl.RelativeTimeFormat('en-GB')

/** How long a moment is past, inside a sentence: "2 days ago" or "just now". */
export function timeAgo(instant: string): string {
  const minutes = Math.floor((Date.now() - Date.parse(instant)) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return ago.format(-minutes, 'minute')
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return ago.format(-hours, 'hour')
  return ago.format(-Math.floor(hours / 24), 'day')
}
