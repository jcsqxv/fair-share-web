import { useState } from 'react'

import { useSeen, type SeenName } from './useSeen'

/**
 * The first of `names` that is new to the person. Chosen once, when what it is
 * about appears: a later one would move the page under someone's finger, and
 * the next one waits until the page is opened again.
 */
export function useHint(names: readonly SeenName[]): SeenName | undefined {
  const { seen } = useSeen()
  const [chosen] = useState(() => seen && names.find((name) => !seen.has(name)))
  return chosen && !seen?.has(chosen) ? chosen : undefined
}
