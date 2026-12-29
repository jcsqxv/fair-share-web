import { useId } from 'react'
import { cn } from 'cn'

type SegmentedProps<T extends string> = {
  legend: string
  /** For when what is around it says the same. */
  isLegendHidden?: boolean
  options: readonly { value: T; label: string }[]
  value: T
  onValueChange: (value: T) => void
  className?: string
  'aria-describedby'?: string
}

/** One choice out of a few, all visible. Radio buttons underneath. */
export function Segmented<T extends string>({
  legend,
  isLegendHidden = false,
  options,
  value,
  onValueChange,
  className,
  'aria-describedby': describedBy,
}: SegmentedProps<T>) {
  const name = useId()
  return (
    <fieldset
      data-slot="segmented"
      aria-describedby={describedBy}
      className={cn('min-w-0', className)}
    >
      <legend
        className={isLegendHidden ? 'sr-only' : 'mb-1.5 text-[0.9375rem]'}
      >
        {legend}
      </legend>
      <div className="flex flex-wrap gap-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex min-h-12 cursor-pointer items-center justify-center bg-muted px-4.5 pb-0.75 font-medium has-checked:border-b-3 has-checked:border-foreground has-checked:bg-settled has-checked:pb-0 has-focus-visible:z-1 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onValueChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
