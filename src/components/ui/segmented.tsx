import { useId } from 'react'
import { cn } from 'cn'

type SegmentedProps<T extends string> = {
  legend: string
  options: readonly { value: T; label: string }[]
  value: T
  onValueChange: (value: T) => void
  className?: string
}

/** One choice out of a few, all visible. Radio buttons underneath. */
export function Segmented<T extends string>({
  legend,
  options,
  value,
  onValueChange,
  className,
}: SegmentedProps<T>) {
  const name = useId()
  return (
    <fieldset data-slot="segmented" className={cn('min-w-0', className)}>
      <legend className="mb-1.5 text-[0.9375rem] font-semibold">
        {legend}
      </legend>
      <div className="flex flex-wrap gap-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex min-h-12 cursor-pointer items-center justify-center bg-muted px-4.5 font-semibold has-checked:bg-selected has-checked:font-bold has-checked:text-selected-foreground has-focus-visible:z-1 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring forced-colors:has-checked:border-3"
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
