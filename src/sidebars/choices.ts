import { limits } from './arrange'

/** What the person chose about the sidebars. */
export type Choices = {
  isLeftHidden: boolean
  /** How it is while it isn't hidden, so that it comes back the same. */
  isLeftCollapsed: boolean
  leftWidth: number
  isRightOpen: boolean
  rightWidth: number
  shows: 'activity' | 'balances'
}

// The script in index.html reads it too, so that nothing jumps.
const KEY = 'sidebars'

/** Broken or missing values count as never chosen. */
export function readChoices(): Choices {
  const saved = readSaved()
  const width = (name: string, { least, usual, most }: typeof limits.left) => {
    const value = saved[name]
    return typeof value === 'number' && value >= least && value <= most
      ? value
      : usual
  }
  return {
    isLeftHidden: saved.isLeftHidden === true,
    isLeftCollapsed: saved.isLeftCollapsed === true,
    leftWidth: width('leftWidth', limits.left),
    isRightOpen: saved.isRightOpen === true,
    rightWidth: width('rightWidth', limits.right),
    shows: saved.shows === 'balances' ? 'balances' : 'activity',
  }
}

/** Keeps them in this browser, and what another tab chose about the rest. */
export function saveChoices(changed: Partial<Choices>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readChoices(), ...changed }))
  } catch {
    // Not allowed to, so they last until the page closes.
  }
}

function readSaved(): Record<string, unknown> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return typeof saved === 'object' && saved !== null
      ? (saved as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}
