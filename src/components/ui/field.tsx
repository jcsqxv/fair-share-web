import { useId, type ReactNode } from 'react'
import { cn } from 'cn'

type ControlProps = {
  id: string
  'aria-describedby': string | undefined
  'aria-invalid': true | undefined
}

type FieldProps = {
  label: string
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
      <label htmlFor={id} className="text-[0.9375rem] font-semibold">
        {label}
        {optional && (
          <>
            {' '}
            <span className="font-normal">(optional)</span>
          </>
        )}
      </label>
      {children({
        id,
        'aria-describedby': describedBy || undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {error && (
        <p
          id={errorId}
          className="block-problem py-2.5 pr-3.5 pl-5 text-[0.9375rem] leading-snug font-bold"
        >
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
