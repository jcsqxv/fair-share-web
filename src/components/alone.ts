import { useLayoutEffect, useSyncExternalStore } from 'react'

// Kept outside React, as pages with one message also show where the rest of
// the app isn't there.
let count = 0
const listeners = new Set<() => void>()

function change(by: 1 | -1) {
  count += by
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Takes back the room that index.html left for them. */
export function clearSides() {
  const { style, dataset } = document.documentElement
  style.removeProperty('--left')
  style.removeProperty('--right')
  delete dataset.sidebars
}

/** For a page that only says one thing: nothing shows beside it. */
export function useStandsAlone(isAlone: boolean) {
  useLayoutEffect(() => {
    if (!isAlone) return
    clearSides()
    change(1)
    return () => change(-1)
  }, [isAlone])
}

export const useIsAlone = () => useSyncExternalStore(subscribe, () => count > 0)
