import { createContext, useContext, useEffect } from 'react'
import { useLocation } from 'react-router'

/** A page the person has been on. */
export type Visit = {
  key: string
  path: string
  /** Its address, with any filters. */
  to: string
  /** The same for all tabs of a group, which count as one page. */
  spot: string
  label: string
  isForm: boolean
  isTab: boolean
  groupId?: string
}

type VisitedValue = {
  /** The page to go back to, unless there is none in the app. */
  before?: Visit
  goBack: () => void
  /** What the open page is called on the way back to it. */
  name: (label: string) => void
  /** Never leads back to this page, or one under it. */
  forget: (path: string) => void
}

export const VisitedContext = createContext<VisitedValue | undefined>(undefined)

export function useVisited(): VisitedValue {
  const visited = useContext(VisitedContext)
  if (!visited) throw new Error('useVisited needs a VisitedProvider')
  return visited
}

/** Says what the open page is called, once that is known. */
export function useVisitName(label: string) {
  const { name } = useVisited()
  const { key } = useLocation()
  useEffect(() => name(label), [name, label, key])
}
