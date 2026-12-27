import type { ReactNode } from 'react'
import { generatePath, useMatches } from 'react-router'

/** Where a page sits, for the bar at the top. Set as its route's `handle`. */
export type Place = {
  title: string
  /** The page one level up, as a route path. Only home has none. */
  up?: string
  /** Belongs to the tab above it, however the person got here. */
  isInTab?: boolean
  /** Something to finish or cancel, which gets a bar with only Cancel. */
  task?: boolean
  /** What that bar says, when it's more than the title. */
  barTitle?: (group: string, expense: string) => ReactNode
  /** One of a group's tabs, rather than a page inside. */
  isTab?: boolean
}

/** The open page's place, with the address of the page above it filled in. */
export function usePlace() {
  const { handle, params = {} } = useMatches().at(-1) ?? {}
  const place = (handle ?? { title: '' }) as Place
  return {
    ...place,
    up: place.up && generatePath(place.up, params),
    isTab: place.isTab ?? false,
    groupId: params.id,
    expenseId: params.expenseId,
    recurringId: params.recurringId,
    paymentId: params.settlementId,
  }
}
