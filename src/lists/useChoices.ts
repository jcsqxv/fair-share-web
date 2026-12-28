import { useSearchParams } from 'react-router'

import type { Shape } from '@/account/shapes'

export type Option = {
  value: string
  label: string
  /** Beside a person's name. */
  shape?: Shape
  isYou?: boolean
}

export type Filter = {
  /** Its name in the address. */
  name: string
  label: string
  /** The usual one first, which has no value. */
  options: readonly Option[]
  /** The options are ids that are still loading. */
  isLoading?: boolean
}

export const LONGEST_QUERY = 100
const uuid = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i
export const isUuid = (text: string) => uuid.test(text)

/** The API refuses control characters and a longer search. */
export const readQuery = (address: URLSearchParams, name = 'q') =>
  (address.get(name) ?? '')
    .replace(/\p{Cc}/gu, ' ')
    .trim()
    .slice(0, LONGEST_QUERY)
    .trim()

/**
 * What is searched for and filtered by, which the address keeps. Anyone can
 * type an address, so a value that isn't an option is ignored.
 */
export function useChoices(filters: readonly Filter[] = [], queryName = 'q') {
  const [address, setAddress] = useSearchParams()
  const query = readQuery(address, queryName)
  const valueOf = ({ name, options, isLoading }: Filter) => {
    const value = address.get(name) ?? ''
    return (isLoading && isUuid(value)) ||
      options.some((option) => option.value === value)
      ? value
      : ''
  }

  const change = (changes: Record<string, string>) =>
    setAddress(
      (now) => {
        const next = new URLSearchParams(now)
        for (const [name, value] of Object.entries(changes)) {
          if (value) next.set(name, value)
          else next.delete(name)
        }
        return next
      },
      // "Back" leaves the page, instead of undoing one filter at a time.
      { replace: true, preventScrollReset: true },
    )

  const values = Object.fromEntries(
    filters.map((filter) => [filter.name, valueOf(filter)]),
  )
  return {
    query,
    values,
    /** Changes with any of them. */
    all: [query, ...Object.values(values)].join('\n'),
    /** For the toolbar. */
    tools: {
      query,
      onQuery: (text: string) => change({ [queryName]: text }),
      filters: filters.map((filter) => ({
        ...filter,
        value: valueOf(filter),
        onChange: (value: string) => change({ [filter.name]: value }),
      })),
      count: Object.values(values).filter(Boolean).length,
      onClear: () =>
        change({
          [queryName]: '',
          ...Object.fromEntries(filters.map(({ name }) => [name, ''])),
        }),
    },
  }
}
