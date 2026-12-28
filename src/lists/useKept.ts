import { startTransition, useEffect, useState } from 'react'

/**
 * Keeps what a list last showed when a search or filter fails, instead of
 * taking it away. A new answer comes as a transition, so that rows can slide.
 */
export function useKept<Data>(data: Data | undefined): Data | undefined {
  const [kept, setKept] = useState(data)
  // The first one needn't wait.
  if (kept === undefined && data !== undefined) setKept(data)
  useEffect(() => {
    if (data !== undefined) startTransition(() => setKept(data))
  }, [data])
  return kept ?? data
}
