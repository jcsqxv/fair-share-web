import type { CSSProperties } from 'react'

import { formatBalance } from './money'

type BlockAmountProps = {
  /** Without a sign: the words beside it say which way it goes. */
  minorUnits: number
  currency: string
  /** The other balances shown next to it in the same currency. */
  beside?: readonly number[]
}

/** A balance as large as its block of colour allows, on one line. */
export function BlockAmount({
  minorUnits,
  currency,
  beside,
}: BlockAmountProps) {
  const amount = formatBalance(minorUnits, currency, beside)
  const digits = amount.replace(/\D/g, '').length
  // Roughly how wide the text is, in its own font size.
  const width = 1.05 + 0.66 * digits + 0.36 * (amount.length - digits)
  return (
    <span className="@container block">
      <span
        style={{ '--width': width } as CSSProperties}
        className="block text-[min(4.25rem,calc(100cqi/var(--width)))] leading-[0.86] font-black tracking-[-0.03em] whitespace-nowrap md:text-[min(6.5rem,calc(100cqi/var(--width)))]"
      >
        <span className="mr-[0.1em] inline-block text-[max(0.3em,0.875rem)] leading-none font-extrabold tracking-normal">
          {currency}&nbsp;
        </span>
        {amount}
      </span>
    </span>
  )
}
