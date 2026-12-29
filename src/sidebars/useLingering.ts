import { useEffect, useState } from 'react'

import { MOVES } from './SidebarsProvider'

/** The last value for as long as closing takes, so that it isn't empty then. */
export function useLingering<Value>(value: Value | undefined) {
  const [last, setLast] = useState(value)
  if (value !== undefined && value !== last) setLast(value)
  useEffect(() => {
    if (value !== undefined) return
    const timer = setTimeout(() => setLast(undefined), MOVES)
    return () => clearTimeout(timer)
  }, [value])
  return value ?? last
}
