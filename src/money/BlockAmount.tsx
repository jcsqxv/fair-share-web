import type { CSSProperties } from 'react'

import { formatBalance } from './money'

type BlockAmountProps = {
  /** Without a sign: the words beside it say which way it goes. */
  minorUnits: number
  currency: string
  /** The other balances shown next to it in the same currency. */
  beside?: readonly number[]
  size?: keyof typeof sizes
  /** Leaves the currency to screen readers, when a block beside it shows it. */
  hideCurrency?: boolean
}

const sizes = {
  /** Fits a bar at the bottom of a phone, and a panel beside a form. */
  small:
    'text-[min(1.5rem,calc(100cqi/var(--width)))] md:text-[min(5.75rem,calc(100cqi/var(--width)))]',
  medium:
    'text-[min(4.25rem,calc(100cqi/var(--width)))] md:text-[min(6.5rem,calc(100cqi/var(--width)))]',
  large:
    'text-[min(7.375rem,calc(100cqi/var(--width)))] md:text-[min(14.375rem,calc(100cqi/var(--width)))]',
}

/** A balance as large as its block of colour allows, on one line. */
export function BlockAmount({
  minorUnits,
  currency,
  beside,
  size = 'medium',
  hideCurrency = false,
}: BlockAmountProps) {
  const amount = formatBalance(minorUnits, currency, beside)
  const digits = amount.replace(/\D/g, '').length
  // Roughly how wide the text is, in its own font size.
  const width =
    (hideCurrency ? 0 : 1.05) + 0.66 * digits + 0.36 * (amount.length - digits)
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
              : 'mr-[0.1em] inline-block text-[max(0.3em,0.875rem)] leading-none font-extrabold tracking-normal'
          }
        >
          {currency}&nbsp;
        </span>
        {amount}
      </span>
    </span>
  )
}
