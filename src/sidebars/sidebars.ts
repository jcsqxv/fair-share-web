import { createContext, useContext } from 'react'

import type { Arrangement, Side } from './arrange'
import type { Choices } from './choices'

type SidebarsValue = Arrangement & {
  /** The one that lies over the page, when there is no room beside it. */
  over: Side | undefined
  shows: Choices['shows']
  show: (what: Choices['shows']) => void
  /** Hides one, or brings it back the way it was. */
  toggle: (side: Side) => void
  /** Between open and collapsed. */
  collapse: (isCollapsed: boolean) => void
  closeOver: () => void
  /** `isDone` once it's let go, which is when it's worth remembering. */
  resize: (side: Side, width: number, isDone: boolean) => void
}

export const SidebarsContext = createContext<SidebarsValue | undefined>(
  undefined,
)

export function useSidebars(): SidebarsValue {
  const sidebars = useContext(SidebarsContext)
  if (!sidebars) throw new Error('useSidebars needs a SidebarsProvider')
  return sidebars
}

/** The buttons in the bar and in the sidebar, to give the focus back to. */
export const buttonIds = {
  groups: 'groups-button',
  collapse: 'collapse-button',
  side: 'side-button',
}
