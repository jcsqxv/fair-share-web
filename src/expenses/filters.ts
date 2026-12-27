/** The orders to choose from, and what the API calls each. */
export const sorts = {
  newest: { label: 'Newest first', query: 'expenseDate,desc' },
  oldest: { label: 'Oldest first', query: 'expenseDate,asc' },
  largest: { label: 'Largest first', query: 'groupAmount,desc' },
  smallest: { label: 'Smallest first', query: 'groupAmount,asc' },
  name: { label: 'Name, A to Z', query: 'title,asc' },
} as const

export type Sort = keyof typeof sorts

export const isSort = (text: string): text is Sort => Object.hasOwn(sorts, text)

export type Filters = {
  payer?: string
  category?: string
  from?: string
  to?: string
  deleted?: true
  sort: Sort
}

const uuid = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i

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
  return {
    ...read('payer', (text) => uuid.test(text)),
    ...read('category', (text) => text.trim() !== ''),
    ...read('from', isDate),
    ...read('to', isDate),
    ...(address.get('deleted') === '1' && { deleted: true }),
    sort: isSort(sort) ? sort : 'newest',
  }
}

export function writeFilters(filters: Filters): URLSearchParams {
  const { payer, category, from, to, deleted, sort } = filters
  const address = new URLSearchParams()
  if (payer) address.set('payer', payer)
  if (category) address.set('category', category)
  if (from) address.set('from', from)
  if (to) address.set('to', to)
  if (deleted) address.set('deleted', '1')
  if (sort !== 'newest') address.set('sort', sort)
  return address
}

/** How many are on. The order isn't one, as it hides nothing. */
export const countFilters = (filters: Filters) =>
  Object.values({ ...filters, sort: undefined }).filter(Boolean).length
