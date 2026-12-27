import type { ReactNode } from 'react'
import { generatePath, useMatches } from 'react-router'

import { useIsWide } from './useIsWide'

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
  /** A section of the account page. Only a phone gives each its own page. */
  isSection?: boolean
  /** One of a group's tabs, rather than a page inside. */
  isTab?: boolean
}

export const accountPlace: Place = { title: 'Your account', up: '/' }

/** The open page's place, with the address of the page above it filled in. */
export function usePlace() {
  const { handle, params = {} } = useMatches().at(-1) ?? {}
  const isWide = useIsWide()
  const own = (handle ?? { title: '' }) as Place
  const isMerged = own.isSection && isWide
  const place = isMerged ? accountPlace : own
  return {
    ...place,
    /** The same for pages that count as one to go back from. */
    spot: isMerged ? '/account' : undefined,
    up: place.up && generatePath(place.up, params),
    isTab: place.isTab ?? false,
    groupId: params.id,
    expenseId: params.expenseId,
    recurringId: params.recurringId,
    paymentId: params.settlementId,
  }
}
