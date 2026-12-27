import { useState } from 'react'

export type Report = {
  text: string
  /** So that the same words twice are announced twice. */
  count: number
  takesFocus: boolean
}

const nothing: Report = { text: '', count: 0, takesFocus: false }

/**
 * What came of an action, for `Outcome` to show. Let it take the focus when
 * the button that was pressed goes away.
 */
export function useOutcome() {
  const [report, setReport] = useState(nothing)
  const tell = (text: string, { takesFocus = false } = {}) =>
    setReport(({ count }) => ({ text, count: count + 1, takesFocus }))
  return [report, tell] as const
}
