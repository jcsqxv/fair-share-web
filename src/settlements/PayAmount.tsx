import { useId, type CSSProperties } from 'react'

import { Button } from '@/components/ui/button'
import { formatAmount } from '@/money/money'
import { widthOf } from '@/money/widthOf'

type PayAmountProps = {
  label: string
  value: string
  onValueChange: (value: string) => void
  currency: string
  help: string
  error: string | undefined
  /** An amount that would be accepted, to put in its place. */
  offer: number | undefined
  onOffer: (amount: number) => void
}

/** The amount of a payment, typed into a block as large as it is shown later. */
export function PayAmount({
  label,
  value,
  onValueChange,
  currency,
  help,
  error,
  offer,
  onOffer,
}: PayAmountProps) {
  const id = useId()
  return (
    <div
      className={`px-5 pt-6 pb-6.5 md:px-10 ${error ? 'block-problem' : 'block-other'}`}
    >
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      <div className="@container mt-1.5 border-b-3 border-ink focus-within:shadow-[0_2px_0_var(--ink)]">
        <div className="flex items-end gap-3.5">
          <span className="pb-3 text-[1.375rem] leading-none font-medium">
            {currency}
          </span>
          <input
            id={id}
            value={value}
            onChange={(event) => onValueChange(event.target.value)}
            // Not type="number": it changes on scroll and hides what was typed.
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-help`}
            style={{ '--width': Math.max(widthOf(value), 2) } as CSSProperties}
            className="h-[1.05em] w-full min-w-0 bg-transparent text-[max(1.25rem,min(clamp(4.25rem,11vw,7rem),calc((100cqi-12.5rem)/var(--width))))] leading-none font-black tracking-[-0.03em] outline-none"
          />
        </div>
      </div>
      <p id={`${id}-help`} className={`mt-3 ${error ? 'font-medium' : ''}`}>
        {error ?? help}
      </p>
      {offer !== undefined && (
        <Button
          type="button"
          variant="outline"
          className="mt-3"
          onClick={() => onOffer(offer)}
        >
          Use {formatAmount(offer, currency)}
        </Button>
      )}
    </div>
  )
}
