import { useSyncExternalStore } from 'react'

/** What stands for any amount. Always four, so that it says nothing. */
export const HIDDEN = '****'

// Kept in this browser, also after signing out.
const KEY = 'hide-amounts'

const listeners = new Set<() => void>()
// Read before anything is drawn, so that no amount shows for a moment first.
let hidden = read()

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== null
  } catch {
    return false
  }
}

function show(next: boolean) {
  hidden = next
  for (const listener of listeners) listener()
}

export const areHidden = () => hidden

/** Changes every amount at once, also in other tabs. */
export function hideAmounts(next: boolean) {
  show(next)
  try {
    if (next) localStorage.setItem(KEY, 'yes')
    else localStorage.removeItem(KEY)
  } catch {
    // Not allowed to, so it lasts until the page closes.
  }
}

/** Back to what is saved in the browser, as when the app starts. */
export const rereadHidden = () => show(read())

// Changed in another tab, or everything was cleared there.
window.addEventListener('storage', ({ key }) => {
  if (key === KEY || key === null) rereadHidden()
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/**
 * Whether amounts are hidden. Whatever shows one has to use this, or it keeps
 * showing what it showed before.
 */
export const useHidden = () => useSyncExternalStore(subscribe, areHidden)

// A currency's code with its number, such as the API writes into its texts. One
// that was cut off keeps none of its digits.
const AMOUNT = /\b([A-Z]{3})([ \u00A0])[−-]?\d(?:[\d,.]*\d)?/g

/** Hides the amounts in a text that the API wrote. */
export const hideIn = (text: string) =>
  hidden ? text.replace(AMOUNT, `$1$2${HIDDEN}`) : text

/** For a label or a tip, which can only be read out. */
export const spoken = (text: string) =>
  hidden ? text.replaceAll(HIDDEN, 'hidden') : text
