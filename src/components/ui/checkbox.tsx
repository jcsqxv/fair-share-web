import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from 'cn'

type CheckboxProps = Omit<ComponentProps<'input'>, 'type'> & {
  label: ReactNode
  description?: ReactNode
}

export function Checkbox({
  label,
  description,
  className,
  ...props
}: CheckboxProps) {
  const descriptionId = useId()
  return (
    <div className={cn('flex flex-col', className)}>
      <label className="flex min-h-11 cursor-pointer items-center gap-3.5 text-lg font-semibold has-disabled:cursor-not-allowed has-disabled:text-disabled-foreground">
        <input
          type="checkbox"
          data-slot="checkbox"
          aria-describedby={description ? descriptionId : undefined}
          className="size-5.5 shrink-0 accent-ink"
          {...props}
        />
        {label}
      </label>
      {description && (
        <p id={descriptionId} className="-mt-2 pl-9 text-muted-foreground">
          {description}
        </p>
      )}
    </div>
  )
}
