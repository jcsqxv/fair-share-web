import { useSyncExternalStore } from 'react'

export type Appearance = 'device' | 'light' | 'dark'

export const appearances: { value: Appearance; label: string }[] = [
  { value: 'device', label: 'Same as my device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

// The script in index.html reads it too, to set the colours before anything
// shows.
const KEY = 'appearance'

const listeners = new Set<() => void>()
let chosen = read()

function read(): Appearance {
  try {
    const saved = localStorage.getItem(KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'device'
  } catch {
    return 'device'
  }
}

function show(appearance: Appearance) {
  chosen = appearance
  // Without one, the stylesheet's own applies, which follows the device.
  const { style, dataset } = document.documentElement
  // For the built stylesheet, which the style doesn't reach.
  if (appearance === 'device') delete dataset.appearance
  else dataset.appearance = appearance
  style.colorScheme = appearance === 'device' ? '' : appearance
  // Without "only", Safari may recolour a light page for a dark device. A
  // browser that doesn't know the word keeps the value above.
  if (appearance === 'light') style.colorScheme = 'only light'
  paintBar(appearance)
  listeners.forEach((listener) => listener())
}

/** The browser's bar takes its colour from index.html, not the styles. */
function paintBar(appearance: Appearance) {
  const bars = document.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"]',
  )
  for (const bar of bars) {
    const scheme = appearance === 'device' ? bar.dataset.scheme : appearance
    bar.content = scheme === 'dark' ? '#18181c' : '#ffffff'
  }
}

/** Changes the colours at once, and remembers them on this device. */
export function chooseAppearance(appearance: Appearance) {
  show(appearance)
  try {
    if (appearance === 'device') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, appearance)
  } catch {
    // Not allowed to, so it lasts until the page closes.
  }
}

// Changed in another tab, or everything was cleared there.
window.addEventListener('storage', ({ key }) => {
  if (key === KEY || key === null) show(read())
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const useAppearance = () => useSyncExternalStore(subscribe, () => chosen)
