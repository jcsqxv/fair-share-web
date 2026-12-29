import type { CSSProperties } from 'react'

import { decimalsOf } from './decimals'
import { describeCurrency } from './describeCurrency'
import { Stars } from './Stars'
import { useHidden } from './hidden'
import { formatMoney, shownAmount, shownBalance } from './money'
import { widthOf } from './widthOf'

type BlockAmountProps = {
  /** Never below 0: the words beside it say which way it goes. */
  minorUnits: number
  /** What to show for now, while it counts up or down to that. */
  shown?: number | undefined
  /** Says so once more, as in a list of who is owed and who owes. */
  sign?: '+' | '−' | undefined
  currency: string
  /** The other balances shown next to it in the same currency. */
  beside?: readonly number[]
  /** The amounts in blocks as wide as this one, to be as large as theirs. */
  alike?: readonly string[]
  /** The same on a phone, where fewer may be beside it. */
  alikeOnPhone?: readonly string[]
  /** Always shows the decimals, as for a payment. */
  isExact?: boolean
  size?: keyof typeof sizes
  /** Leaves the currency to screen readers, when a block beside it shows it. */
  hideCurrency?: boolean
  /** For the list of groups, where currencies differ. */
  isCurrencyBold?: boolean
  /** Shows it also while amounts are hidden, in a form. */
  isShown?: boolean
}

const sizes = {
  /** Fits a bar at the bottom of a phone, and a panel beside a form. */
  small:
    'text-[min(1.5rem,calc(100cqi/var(--width)))] md:text-[min(5.75rem,calc(100cqi/var(--width)))]',
  medium:
    'text-[min(4.25rem,calc(100cqi/var(--width)))] md:text-[min(6.5rem,calc(100cqi/var(--width)))]',
  /** The person's own, above or beside those of others. */
  own: 'text-[min(clamp(4.75rem,10*var(--page-part),7.75rem),calc(100cqi/var(--width)))]',
  person:
    'text-[min(clamp(2.5rem,5.4*var(--page-part),4.25rem),calc(100cqi/var(--width)))]',
  /** One of a grid of groups. */
  tile: 'text-[min(2.5rem,calc(100cqi/var(--phone-width)))] md:text-[min(clamp(2.375rem,5*var(--page-part),3.375rem),calc(100cqi/var(--width)))]',
  total:
    'text-[min(clamp(3.5rem,10*var(--page-part),6.5rem),calc(100cqi/var(--width)))]',
  payment:
    'text-[min(clamp(4rem,9*var(--page-part),6.75rem),calc(100cqi/var(--width)))]',
}

/** A balance as large as its block of colour allows, on one line. */
export function BlockAmount({
  minorUnits,
  shown = minorUnits,
  sign,
  currency,
  beside,
  alike = [],
  alikeOnPhone = alike,
  isExact = false,
  size = 'medium',
  hideCurrency = false,
  isCurrencyBold = false,
  isShown = false,
}: BlockAmountProps) {
  const isHidden = useHidden() && !isShown
  if (decimalsOf(currency) === undefined) {
    return (
      <span className="block text-lg leading-tight font-medium">
        {formatMoney(minorUnits, currency)}
      </span>
    )
  }

  const format = (one: number) =>
    isExact ? shownAmount(one, currency) : shownBalance(one, currency, beside)
  const amount = format(minorUnits)
  // Roughly how wide the text is, in its own font size.
  const widest = (others: readonly string[]) =>
    (sign ? 0.4 : 0) +
    (hideCurrency ? 0 : 1.05) +
    Math.max(...[amount, ...others].map(widthOf))
  return (
    <span className="@container block">
      <span
        style={
          {
            '--width': widest(alike),
            '--phone-width': widest(alikeOnPhone),
          } as CSSProperties
        }
        className={`block leading-[0.86] font-black tracking-[-0.03em] whitespace-nowrap ${sizes[size]}`}
      >
        <span
          data-tip={describeCurrency(currency).name}
          className={
            hideCurrency
              ? 'sr-only'
              : `mr-[0.1em] inline-block text-[max(0.3em,min(0.875rem,18px))] leading-none tracking-normal ${isCurrencyBold ? 'font-bold' : 'font-medium'}`
          }
        >
          {currency}&nbsp;
        </span>
        {sign && (
          <span className="mr-[0.15em] inline-block align-[0.75em] text-[0.44em] leading-none font-medium tracking-normal">
            {sign}
          </span>
        )}
        {/* As large as the number would be, so that nothing jumps. */}
        {isHidden ? <Stars /> : format(shown)}
      </span>
    </span>
  )
}
