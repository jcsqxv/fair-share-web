import { generatePath, useMatches } from 'react-router'

/** Where a page sits, for the bar at the top. Set as its route's `handle`. */
export type Place = {
  title: string
  /** The page one level up, as a route path. Only home has none. */
  up?: string
  /** Something to finish or cancel, which gets the dark bar. */
  task?: boolean
  /** The path of the group tab this page is, or belongs to. */
  tab?: string
}

/** The open page's place, with the address of the page above it filled in. */
export function usePlace() {
  const { handle, params = {}, pathname = '' } = useMatches().at(-1) ?? {}
  const place = (handle ?? { title: '' }) as Place
  const tab = place.tab && generatePath(place.tab, params)
  return {
    ...place,
    up: place.up && generatePath(place.up, params),
    tab,
    isTab: tab === pathname.replace(/\/$/, ''),
    groupId: params.id,
    expenseId: params.expenseId,
  }
}
