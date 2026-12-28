import {
  useId,
  type ChangeEvent,
  type CSSProperties,
  type ReactNode,
} from 'react'

import { widthOf } from './widthOf'

type AmountBlockProps = {
  label: string
  value: string
  onValueChange: (value: string, event: ChangeEvent<HTMLInputElement>) => void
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
            value={value}
            onChange={(event) => onValueChange(event.target.value, event)}
            onBlur={onBlur}
            placeholder={placeholder}
            // Not type="number": it changes on scroll and hides what was typed.
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-help`}
            style={
              {
                '--width': Math.max(widthOf(value || (placeholder ?? '')), 2),
              } as CSSProperties
            }
            className={`h-[1.05em] w-full min-w-0 bg-transparent text-[max(min(1.25rem,24px),min(clamp(4.25rem,11vw,7rem),calc((100cqi-var(--spacing)*34)/var(--width))))] leading-none font-black tracking-[-0.03em] outline-none placeholder:text-current ${isFilledIn ? '' : 'placeholder:opacity-45'}`}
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
