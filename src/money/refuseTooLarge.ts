import { isTooLarge } from './money'

/**
 * Whether typing takes an amount over the most the API accepts. Lowering an
 * amount that is already over always works.
 */
export function refuseTooLarge(
  text: string,
  before: string,
  currency: string,
): boolean {
  const number = (typed: string) => Number(typed.replace(/[,\s]/g, ''))
  return isTooLarge(text, currency) && number(text) >= number(before)
}
