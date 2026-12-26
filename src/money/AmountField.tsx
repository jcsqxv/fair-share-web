import { useState, type ReactNode } from 'react'

import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { parseAmount } from './money'

type AmountFieldProps = {
  label?: string
  /** What was typed. Read it with `parseAmount` when saving. */
  value: string
  onValueChange: (value: string) => void
  currency: string
  /** From saving the form. It comes before the field's own check. */
  error?: string | undefined
  help?: ReactNode
  className?: string
}

export function AmountField({
  label = 'Amount',
  value,
  onValueChange,
  currency,
  error,
  help,
  className,
}: AmountFieldProps) {
  // Nobody wants to be corrected while still typing.
  const [left, setLeft] = useState(false)
  const problem =
    left && value.trim() ? parseAmount(value, currency).error : undefined

  return (
    <Field
      label={label}
      error={error ?? problem}
      help={help}
      className={className}
    >
      {(control) => (
        <Input
          {...control}
          value={value}
          onChange={(event) => {
            setLeft(false)
            onValueChange(event.target.value)
          }}
          onBlur={() => setLeft(true)}
          // Not type="number": it changes on scroll and hides what was typed.
          inputMode="decimal"
          autoComplete="off"
          className="h-15 font-heading text-[1.625rem] font-semibold"
        />
      )}
    </Field>
  )
}
