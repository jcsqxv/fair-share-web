import { useSyncExternalStore } from 'react'

// Where Tailwind's `md:` starts.
const wide = () => window.matchMedia('(min-width: 48rem)')

function subscribe(listener: () => void) {
  const query = wide()
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

/** For what CSS alone can't do differently on a phone. */
export const useIsWide = () =>
  useSyncExternalStore(subscribe, () => wide().matches)
