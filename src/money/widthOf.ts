/** Roughly how wide an amount is in the font of a block, in its font size. */
export function widthOf(amount: string): number {
  const digits = amount.replace(/\D/g, '').length
  return 0.66 * digits + 0.36 * (amount.length - digits)
}
