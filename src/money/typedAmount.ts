import { groupDigits } from './money'

/** The typed text, without commas for show, and where the cursor is in it. */
export type Typed = { text: string; cursor: number }

type Selection = { start: number; end: number }

type Edit = {
  /** What the field has in it now, and where its cursor is. */
  shown: string
  cursor: number
  /** What was selected just before, if that is known. */
  selected?: Selection | undefined
  /** Whether it was the Delete key, rather than Backspace. */
  isForward?: boolean
}

/** Where the cursor of the field is in `text`, which has no commas for show. */
export function toTextCursor(text: string, cursor: number): number {
  const shown = groupDigits(text)
  // Then the commas are the person's own, and part of the text.
  if (shown === text) return cursor
  return shown.slice(0, cursor).replaceAll(',', '').length
}

/** Where to put the cursor of the field: right behind the same character. */
export function toShownCursor({ text, cursor }: Typed): number {
  const shown = groupDigits(text)
  if (shown === text) return cursor
  let at = 0
  for (let left = cursor; left > 0; at++) if (shown[at] !== ',') left--
  return at
}

/**
 * What `text` becomes when the field that shows it, grouped, is edited. Only
 * the commas that were there for show are left out, never one that was typed.
 */
export function applyEdit(text: string, edit: Edit): Typed {
  const { selected, isForward = false } = edit
  const { start, end, added } = findChange(groupDigits(text), edit)
  let from = toTextCursor(text, start)
  let to = toTextCursor(text, end)
  const isOnlyComma = start < end && from === to && !added
  // Someone who selects just the comma isn't pointing at a digit.
  if (isOnlyComma && (!selected || selected.start === selected.end)) {
    if (isForward) to++
    else from--
  }
  return {
    text: text.slice(0, from) + added + text.slice(to),
    cursor: from + added.length,
  }
}

/** Which part of `before` was replaced, and by what. */
function findChange(before: string, { shown, cursor, selected }: Edit) {
  if (selected) {
    // Comparing alone can't tell a pasted "1,235" from a 5 typed over the 4 of
    // "1,234", and then it matters whose comma it is.
    const { start, end } = selected
    const rest = before.slice(end)
    const isReplaced =
      shown.length >= start + rest.length &&
      shown.startsWith(before.slice(0, start)) &&
      shown.endsWith(rest)
    if (isReplaced) {
      const added = shown.slice(start, shown.length - rest.length)
      return { start, end, added }
    }
  }
  // What is behind the cursor was there already.
  const isKept = before.endsWith(shown.slice(cursor))
  const until = isKept ? cursor : shown.length
  const end = before.length - (shown.length - until)
  let start = 0
  while (start < Math.min(until, end) && before[start] === shown[start]) start++
  return { start, end, added: shown.slice(start, until) }
}
