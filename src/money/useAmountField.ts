import {
  useEffect,
  useEffectEvent,
  useRef,
  type InputEvent as ReactInputEvent,
  type KeyboardEvent,
} from 'react'

import { groupDigits } from './money'
import {
  applyEdit,
  toShownCursor,
  toTextCursor,
  type Typed,
} from './typedAmount'

type AmountField = {
  /** The text as it was typed, without the commas that are only shown. */
  value: string
  onValueChange: (value: string) => void
  /** Whether typing may not lead to this. The field then stays as it was. */
  isRefused?: ((value: string) => boolean) | undefined
  onRefused?: (() => void) | undefined
}

/** Where the cursor was before and after a change, for undo and redo. */
type Step = { before: Typed; after: Typed }

/**
 * Props for an input that shows an amount with commas while someone types it.
 * It has an undo of its own, as browsers lose theirs when a value is set.
 */
export function useAmountField({
  value,
  onValueChange,
  isRefused,
  onRefused,
}: AmountField) {
  const input = useRef<HTMLInputElement>(null)
  const selected = useRef<{ start: number; end: number }>(undefined)
  const history = useRef({
    now: value,
    past: [] as Step[],
    future: [] as Step[],
  })
  const shown = groupDigits(value)

  /** Forgets the history when the value was changed from outside the field. */
  function currentHistory() {
    if (history.current.now !== value) {
      history.current = { now: value, past: [], future: [] }
    }
    return history.current
  }

  // Not onChange, which leaves out pasting what the field shows already. The
  // commas are the person's own then.
  function onInput({
    currentTarget: target,
    nativeEvent,
  }: ReactInputEvent<HTMLInputElement>) {
    const before = selected.current
    selected.current = undefined
    const cursor = target.selectionStart ?? target.value.length
    const next = applyEdit(value, {
      shown: target.value,
      cursor,
      selected: before,
      isForward:
        nativeEvent instanceof InputEvent &&
        nativeEvent.inputType.endsWith('Forward'),
    })
    if (next.text === value) return show(target, next)
    if (isRefused?.(next.text)) {
      const at = before?.start ?? Math.max(0, cursor - 1)
      show(target, { text: value, cursor: toTextCursor(value, at) })
      return onRefused?.()
    }
    const steps = currentHistory()
    steps.past.push({
      before: {
        text: value,
        cursor: toTextCursor(value, before?.end ?? shown.length),
      },
      after: next,
    })
    steps.future = []
    steps.now = next.text
    show(target, next)
    onValueChange(next.text)
  }

  function step(from: 'past' | 'future') {
    const target = input.current
    const steps = currentHistory()
    const last = steps[from].pop()
    if (!target || !last) return
    const isUndo = from === 'past'
    steps[isUndo ? 'future' : 'past'].push(last)
    const next = isUndo ? last.before : last.after
    steps.now = next.text
    show(target, next)
    onValueChange(next.text)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!(event.metaKey || event.ctrlKey) || event.altKey) return
    const key = event.key.toLowerCase()
    const isRedo = key === 'y' ? event.ctrlKey : key === 'z' && event.shiftKey
    if (!isRedo && key !== 'z') return
    event.preventDefault()
    step(isRedo ? 'future' : 'past')
  }

  // React's own onBeforeInput leaves out deleting and undoing.
  const onBeforeInput = useEffectEvent((event: InputEvent) => {
    const { selectionStart: start, selectionEnd: end } = input.current ?? {}
    selected.current = start == null || end == null ? undefined : { start, end }
    // From a menu, or by shaking a phone.
    if (!event.inputType.startsWith('history')) return
    event.preventDefault()
    step(event.inputType === 'historyRedo' ? 'future' : 'past')
  })
  useEffect(() => {
    const target = input.current
    const listen = (event: InputEvent) => onBeforeInput(event)
    target?.addEventListener('beforeinput', listen)
    return () => target?.removeEventListener('beforeinput', listen)
  }, [])

  return { ref: input, value: shown, onInput, onKeyDown }
}

/**
 * Here rather than by React, which would move the cursor to the end. Leaves the
 * field alone when it's right already, so that nothing reads it again.
 */
function show(target: HTMLInputElement, typed: Typed) {
  const shown = groupDigits(typed.text)
  if (target.value === shown) return
  const cursor = toShownCursor(typed)
  target.value = shown
  target.setSelectionRange(cursor, cursor)
}
