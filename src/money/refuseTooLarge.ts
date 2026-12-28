import type { ChangeEvent } from 'react'

import { isTooLarge } from './money'

/**
 * Undoes typing that takes an amount over the most the API accepts, and says
 * whether it did. Lowering an amount that is already over always works.
 */
export function refuseTooLarge(
  { target }: ChangeEvent<HTMLInputElement>,
  before: string,
  currency: string,
): boolean {
  const number = (text: string) => Number(text.replace(/[,\s]/g, ''))
  if (
    !isTooLarge(target.value, currency) ||
    number(target.value) < number(before)
  ) {
    return false
  }
  // Here rather than by React, which would move the cursor to the end.
  const at = Math.max(0, (target.selectionStart ?? 1) - 1)
  target.value = before
  target.setSelectionRange(at, at)
  return true
}
