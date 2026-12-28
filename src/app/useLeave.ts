import type { MouseEvent } from 'react'

import { useVisited } from './visited'

/** Makes a link go back to the page before. Without one, it goes where it says. */
export function useLeave() {
  const { before, goBack } = useVisited()
  return (event: MouseEvent) => {
    // Those keys open the link in a new tab or window.
    const { metaKey, ctrlKey, shiftKey, altKey } = event
    if (!before || metaKey || ctrlKey || shiftKey || altKey) return
    event.preventDefault()
    goBack()
  }
}
