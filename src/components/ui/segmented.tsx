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
      <legend className="mb-1.5 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-1 rounded-xl bg-muted p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 flex-auto cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 text-[0.9375rem] font-semibold text-muted-foreground has-checked:bg-card has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-ring"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onValueChange(option.value)}
              className="size-4 accent-owed outline-none"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
