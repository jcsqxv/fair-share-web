import { useCallback, useMemo, useState, type ReactNode } from 'react'
import {
  useLocation,
  useNavigate,
  useNavigationType,
  type Location,
  type NavigationType,
} from 'react-router'

import { usePlace } from './place'
import { VisitedContext, type Visit } from './visited'

/** The browser's history, as far as it is ours, and where in it we are. */
type Visited = { visits: Visit[]; at: number; gone: string[] }

/**
 * Remembers the pages visited, so that "Back" can skip forms and pages that are
 * gone. It moves through the browser's own history, which keeps the scroll
 * positions. A reload or signing in starts it again.
 */
export function VisitedProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const how = useNavigationType()
  const place = usePlace()
  const navigate = useNavigate()

  const visit = visitOf(location, place)
  const [stored, setVisited] = useState<Visited>({
    visits: [visit],
    at: 0,
    gone: [],
  })
  let visited = stored
  if (visited.visits[visited.at]?.key !== visit.key) {
    visited = move(visited, visit, how)
    setVisited(visited)
  }

  const { visits, at, gone } = visited
  const index = visits.findLastIndex(
    ({ isForm, spot, path }, i) =>
      i < at &&
      !isForm &&
      spot !== visit.spot &&
      !gone.some((one) => path === one || path.startsWith(`${one}/`)),
  )

  const name = useCallback(
    (label: string) =>
      setVisited((now) => ({
        ...now,
        visits: now.visits.map((one, i) =>
          i === now.at ? { ...one, label } : one,
        ),
      })),
    [setVisited],
  )
  const forget = useCallback(
    (path: string) =>
      setVisited((now) => ({ ...now, gone: [...now.gone, path] })),
    [setVisited],
  )
  const before = visits[index]
  const value = useMemo(
    () => ({
      before,
      goBack: () => void navigate(index - at),
      name,
      forget,
    }),
    [before, index, at, navigate, name, forget],
  )
  return <VisitedContext value={value}>{children}</VisitedContext>
}

function visitOf(
  { key, pathname, search }: Location,
  { title, task, isTab, groupId, spot }: ReturnType<typeof usePlace>,
): Visit {
  return {
    key,
    path: pathname,
    to: pathname + search,
    spot: isTab ? `/groups/${groupId}` : (spot ?? pathname),
    label: title,
    isForm: task ?? false,
    isTab,
    groupId,
  }
}

function move(from: Visited, visit: Visit, how: NavigationType): Visited {
  const { visits, at } = from
  if (how === 'PUSH') {
    return { ...from, visits: [...visits.slice(0, at + 1), visit], at: at + 1 }
  }
  if (how === 'REPLACE') return { ...from, visits: visits.with(at, visit) }
  const found = visits.findIndex(({ key }) => key === visit.key)
  // From before a reload, so nothing is known about what is around it.
  return found < 0
    ? { ...from, visits: [visit], at: 0 }
    : { ...from, at: found }
}
