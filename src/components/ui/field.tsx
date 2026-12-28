import { useId, type ReactNode } from 'react'
import { cn } from 'cn'

type ControlProps = {
  id: string
  'aria-describedby': string | undefined
  'aria-invalid': true | undefined
}

type FieldProps = {
  label: string
  /** For when what is around it says the same. */
  isLabelHidden?: boolean
  /** Marks the field as one that can be left empty. */
  optional?: boolean
  help?: ReactNode
  error?: ReactNode
  className?: string
  /** Draws the control, spreading the given props onto it. */
  children: (control: ControlProps) => ReactNode
}

/** Ties a label, help and error to a control, so they are read out with it. */
export function Field({
  label,
  isLabelHidden = false,
  optional,
  help,
  error,
  className,
  children,
}: FieldProps) {
  const id = useId()
  const helpId = `${id}-help`
  const errorId = `${id}-error`
  const describedBy = [error && errorId, help && helpId]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      data-slot="field"
      className={cn('flex min-w-0 flex-col gap-1.5', className)}
    >
      <label
        htmlFor={id}
        className={isLabelHidden ? 'sr-only' : 'text-[0.9375rem]'}
      >
        {label}
        {optional && <> (optional)</>}
      </label>
      {children({
        id,
        'aria-describedby': describedBy || undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {error && (
        <p id={errorId} className="leading-snug font-medium text-problem-text">
          {error}
        </p>
      )}
      {help && (
        <p id={helpId} className="text-[0.9375rem] text-muted-foreground">
          {help}
        </p>
      )}
    </div>
  )
}
