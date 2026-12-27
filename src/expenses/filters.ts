import { today } from '@/app/dates'
import { isUuid, readQuery } from '@/lists/useChoices'

/** The orders to choose from, and what the API calls each. */
export const sorts = {
  newest: { label: 'Newest', query: 'expenseDate,desc' },
  oldest: { label: 'Oldest', query: 'expenseDate,asc' },
  largest: { label: 'Largest', query: 'groupAmount,desc' },
} as const

export type Sort = keyof typeof sorts

export const isSort = (text: string): text is Sort => Object.hasOwn(sorts, text)

/** The days to choose from. The dates themselves are only for the last. */
export const spans = {
  this: 'This month',
  last: 'Last month',
  dates: 'Choose dates',
} as const

export type Span = keyof typeof spans

export const isSpan = (text: string): text is Span => Object.hasOwn(spans, text)

export type Filters = {
  query?: string
  payer?: string
  category?: string
  when?: Span
  from?: string
  to?: string
  deleted?: true
  sort: Sort
}

/** Whether it's a day that exists, in a year that has been typed in full. */
export function isDate(text: string): boolean {
  if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(text)) return false
  const date = new Date(`${text}T00:00:00Z`)
  // The 30th of February becomes a day in March.
  return !Number.isNaN(+date) && date.toISOString().startsWith(text)
}

/** Anyone can type an address, so whatever makes no sense is left out. */
export function readFilters(address: URLSearchParams): Filters {
  const read = (name: string, isValid: (text: string) => boolean) => {
    const text = address.get(name)
    return text && isValid(text) ? { [name]: text } : {}
  }
  const sort = address.get('sort') ?? ''
  const query = readQuery(address)
  const dates = { ...read('from', isDate), ...read('to', isDate) }
  const when = address.get('when') ?? ''
  return {
    ...(query && { query }),
    ...read('payer', isUuid),
    ...read('category', (text) => text.trim() !== ''),
    ...(when === 'this' || when === 'last'
      ? { when }
      : (when === 'dates' || Object.keys(dates).length > 0) && {
          when: 'dates',
          ...dates,
        }),
    ...(address.get('deleted') === '1' && { deleted: true }),
    sort: isSort(sort) ? sort : 'newest',
  }
}

export function writeFilters(filters: Filters): URLSearchParams {
  const { query, payer, category, when, from, to, deleted, sort } = filters
  const address = new URLSearchParams()
  if (query) address.set('q', query)
  if (payer) address.set('payer', payer)
  if (category) address.set('category', category)
  if (when) address.set('when', when)
  if (when === 'dates' && from) address.set('from', from)
  if (when === 'dates' && to) address.set('to', to)
  if (deleted) address.set('deleted', '1')
  if (sort !== 'newest') address.set('sort', sort)
  return address
}

/** The first and last day they leave, by the calendar where the person is. */
export function daysOf({ when, from, to }: Filters): {
  from?: string
  to?: string
} {
  if (when !== 'this' && when !== 'last') return { from, to }
  const [year = 0, month = 0] = today().split('-').map(Number)
  const day = (months: number, date: number) =>
    new Date(Date.UTC(year, month - 1 + months, date))
      .toISOString()
      .slice(0, 10)
  const months = when === 'this' ? 0 : -1
  // Day 0 is the last one of the month before.
  return { from: day(months, 1), to: day(months + 1, 0) }
}

/** How many are on, without the search. */
export const countFilters = ({
  payer,
  category,
  when,
  deleted,
  sort,
}: Filters) =>
  [payer, category, when, deleted, sort !== 'newest'].filter(Boolean).length
