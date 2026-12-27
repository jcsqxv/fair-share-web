type Counted = { code: string; decimals: number }

const KEY = 'currency-decimals'

let known: ReadonlyMap<string, number> | undefined
/** Goes up when an amount could look different. 0 while nothing is known. */
let version = 0
const listeners = new Set<() => void>()

/** How many decimals the API counts a currency in, if it ever said. */
export const decimalsOf = (currency: string) => read()?.get(currency)

/**
 * Takes over what the API says, and saves it in the browser for the next visit.
 * A currency it no longer lists stays, as groups may still use it.
 */
export function rememberDecimals(currencies: readonly Counted[]) {
  const before = read()
  const now = new Map(before)
  for (const { code, decimals } of currencies) now.set(code, decimals)
  known = now

  const isSame =
    before?.size === now.size &&
    [...now].every(([code, count]) => before.get(code) === count)
  if (isSame) return
  version++
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(now)))
  } catch {
    // The browser keeps nothing. The list is loaded on each visit instead.
  }
  for (const listener of listeners) listener()
}

/** Back to what is saved in the browser, as when the app starts. */
export function forgetDecimals() {
  known = undefined
  version = 0
}

export function decimalsVersion(): number {
  read()
  return version
}

export function onDecimalsChange(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

function read(): ReadonlyMap<string, number> | undefined {
  if (!known) {
    known = readSaved()
    if (known) version = 1
  }
  return known
}

function readSaved(): ReadonlyMap<string, number> | undefined {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (typeof saved !== 'object' || saved === null) return undefined
    const entries = Object.entries(saved)
    const isWhole = entries.every(
      ([, count]) => Number.isInteger(count) && count >= 0,
    )
    return isWhole && entries.length > 0 ? new Map(entries) : undefined
  } catch {
    return undefined
  }
}
