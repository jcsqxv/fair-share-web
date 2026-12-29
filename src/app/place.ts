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
  /** Its bar names who is paid, which only the data says. */
  isPayment?: boolean
  /**
   * The page above, when they share it. Only a phone gives this one a page of
   * its own.
   */
  partOf?: Place
  /** A step of the tour, which has a bar of its own. */
  isTour?: boolean
  /** Only says or asks one thing, so nothing shows beside it. */
  isAlone?: boolean
  /** One of a group's tabs, rather than a page inside. */
  isTab?: boolean
}

export const accountPlace: Place = { title: 'Your account', up: '/' }
export const notificationsPlace: Place = { title: 'Notifications', up: '/' }

/** The open page's place, with the address of the page above it filled in. */
export function usePlace() {
  const { handle, params = {} } = useMatches().at(-1) ?? {}
  const isWide = useIsWide()
  const own = (handle ?? { title: '' }) as Place
  const whole = isWide ? own.partOf : undefined
  const place = whole ?? own
  return {
    ...place,
    /** The same for pages that count as one to go back from. */
    spot: whole && own.up,
    up: place.up && generatePath(place.up, params),
    isTab: place.isTab ?? false,
    groupId: params.id,
    expenseId: params.expenseId,
    recurringId: params.recurringId,
    paymentId: params.settlementId,
    tourStep: params.step,
  }
}
