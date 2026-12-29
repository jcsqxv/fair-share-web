import { useId, type CSSProperties, type ReactNode } from 'react'

import { useAmountField } from './useAmountField'
import { widthOf } from './widthOf'

type AmountBlockProps = {
  label: string
  /** As it was typed. The field adds commas, and leaves them out again. */
  value: string
  onValueChange: (value: string) => void
  /** Whether typing may not lead to this. */
  isRefused?: (value: string) => boolean
  onRefused?: () => void
  onBlur?: () => void
  tone: 'you' | 'other'
  /** The currency, or the field to choose it. */
  currency: ReactNode
  /** Shown while nothing is typed. */
  placeholder?: string
  /** Whether the placeholder counts as the amount. */
  isFilledIn?: boolean
  help: ReactNode
  error: string | undefined
  children?: ReactNode
}

/** An amount, typed into a block as large as it is shown later. */
export function AmountBlock({
  label,
  value,
  onValueChange,
  isRefused,
  onRefused,
  onBlur,
  tone,
  currency,
  placeholder,
  isFilledIn = false,
  help,
  error,
  children,
}: AmountBlockProps) {
  const id = useId()
  const field = useAmountField({ value, onValueChange, isRefused, onRefused })
  return (
    <div
      className={`px-5 pt-6 pb-6.5 md:px-10 ${error ? 'block-problem' : tone === 'you' ? 'block-you' : 'block-other'}`}
    >
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      <div className="@container mt-1.5 border-b-3 border-ink focus-within:shadow-[0_2px_0_var(--ink)]">
        <div className="flex items-end gap-3.5">
          <span className="shrink-0 pb-3 text-[min(1.375rem,7vw)] leading-none font-medium">
            {currency}
          </span>
          <input
            id={id}
            {...field}
            onBlur={onBlur}
            placeholder={placeholder}
            // Not type="number": it changes on scroll and hides what was typed.
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-help`}
            style={
              {
                '--width': Math.max(
                  widthOf(field.value || (placeholder ?? '')),
                  2,
                ),
              } as CSSProperties
            }
            className={`h-[1.05em] w-full min-w-0 bg-transparent text-[max(min(1.25rem,20px),min(clamp(4.25rem,11*var(--page-part),7rem),calc((100cqi-var(--spacing)*34)/var(--width))))] leading-none font-black tracking-[-0.03em] outline-none placeholder:text-current ${isFilledIn ? '' : 'placeholder:opacity-45'}`}
          />
        </div>
      </div>
      <p
        id={`${id}-help`}
        className={`mt-3 text-[min(1rem,7.5vw)] wrap-anywhere ${error ? 'font-medium' : ''}`}
      >
        {error ?? help}
      </p>
      {children}
    </div>
  )
}
