import type { CSSProperties } from 'react'

import { decimalsOf } from './decimals'
import { formatBalance, formatMoney } from './money'

type BlockAmountProps = {
  /** Never below 0: the words beside it say which way it goes. */
  minorUnits: number
  /** Says so once more, as in a list of who is owed and who owes. */
  sign?: '+' | '−' | undefined
  currency: string
  /** The other balances shown next to it in the same currency. */
  beside?: readonly number[]
  /** The amounts in blocks as wide as this one, to be as large as theirs. */
  alike?: readonly number[]
  size?: keyof typeof sizes
  /** Leaves the currency to screen readers, when a block beside it shows it. */
  hideCurrency?: boolean
  /** For the list of groups, where currencies differ. */
  isCurrencyBold?: boolean
}

const sizes = {
  /** Fits a bar at the bottom of a phone, and a panel beside a form. */
  small:
    'text-[min(1.5rem,calc(100cqi/var(--width)))] md:text-[min(5.75rem,calc(100cqi/var(--width)))]',
  medium:
    'text-[min(4.25rem,calc(100cqi/var(--width)))] md:text-[min(6.5rem,calc(100cqi/var(--width)))]',
  /** The person's own, above or beside those of others. */
  own: 'text-[min(clamp(4.75rem,10vw,7.75rem),calc(100cqi/var(--width)))]',
  person: 'text-[min(clamp(2.5rem,5.4vw,4.25rem),calc(100cqi/var(--width)))]',
}

function widthOf(amount: string): number {
  const digits = amount.replace(/\D/g, '').length
  return 0.66 * digits + 0.36 * (amount.length - digits)
}

/** A balance as large as its block of colour allows, on one line. */
export function BlockAmount({
  minorUnits,
  sign,
  currency,
  beside,
  alike = [],
  size = 'medium',
  hideCurrency = false,
  isCurrencyBold = false,
}: BlockAmountProps) {
  if (decimalsOf(currency) === undefined) {
    return (
      <span className="block text-lg leading-tight font-medium">
        {formatMoney(minorUnits, currency)}
      </span>
    )
  }

  const amount = formatBalance(minorUnits, currency, beside)
  // Roughly how wide the text is, in its own font size.
  const width =
    (sign ? 0.4 : 0) +
    (hideCurrency ? 0 : 1.05) +
    Math.max(
      ...[minorUnits, ...alike].map((one) =>
        widthOf(formatBalance(one, currency, beside)),
      ),
    )
  return (
    <span className="@container block">
      <span
        style={{ '--width': width } as CSSProperties}
        className={`block leading-[0.86] font-black tracking-[-0.03em] whitespace-nowrap ${sizes[size]}`}
      >
        <span
          className={
            hideCurrency
              ? 'sr-only'
              : `mr-[0.1em] inline-block text-[max(0.3em,0.875rem)] leading-none tracking-normal ${isCurrencyBold ? 'font-bold' : 'font-medium'}`
          }
        >
          {currency}&nbsp;
        </span>
        {sign && (
          <span className="mr-[0.15em] inline-block align-[0.75em] text-[0.44em] leading-none font-medium tracking-normal">
            {sign}
          </span>
        )}
        {amount}
      </span>
    </span>
  )
}
