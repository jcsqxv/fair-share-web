import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  window.addEventListener('scroll', onChange, { passive: true })
  return () => window.removeEventListener('scroll', onChange)
}

/** Whether the page is scrolled away from its top. */
export const useHasScrolled = () =>
  useSyncExternalStore(subscribe, () => window.scrollY > 0)
