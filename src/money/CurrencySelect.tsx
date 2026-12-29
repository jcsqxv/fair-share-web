import { ErrorReference } from '@/components/ErrorReference'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Select } from '@/components/ui/select'
import { useCurrencies } from './useCurrencies'

type CurrencySelectProps = {
  label?: string
  value: string
  onValueChange: (currency: string) => void
  error?: string | undefined
  /** For in a block with an amount: shows only the code, without a label. */
  compact?: boolean
  className?: string
}

export function CurrencySelect({
  label = 'Currency',
  value,
  onValueChange,
  error,
  compact = false,
  className,
}: CurrencySelectProps) {
  const currencies = useCurrencies()
  const listed = currencies.data?.some(({ code }) => code === value)

  return (
    <Field
      label={label}
      isLabelHidden={compact}
      error={error}
      help={
        currencies.isLoadingError && (
          <>
            Couldn’t load the other currencies.{' '}
            <Button
              // Without this it would submit the form around it.
              type="button"
              variant="link"
              className="px-0"
              onClick={() => void currencies.refetch()}
            >
              Try again
            </Button>
            <ErrorReference error={currencies.error} />
          </>
        )
      }
      className={className}
    >
      {(control) => (
        <div className="relative">
          <Select
            {...control}
            value={value}
            onChange={(event) => onValueChange(event.target.value)}
            className={
              compact
                ? 'h-12 w-25 border-2 border-ink bg-transparent text-transparent'
                : undefined
            }
          >
            {/* The current choice works before the list arrives, or without it. */}
            {!listed && (
              <option value={value} className="text-foreground">
                {value || 'Choose one'}
              </option>
            )}
            {currencies.data?.map(({ code, name }) => (
              <option key={code} value={code} className="text-foreground">
                {code}, {name}
              </option>
            ))}
          </Select>
          {/* Drawn over the choice, whose name would be cut off. With forced
            colours the choice itself stays visible. */}
          {compact && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[min(var(--text-lg),24px)] text-ink forced-colors:hidden"
            >
              {value}
            </span>
          )}
        </div>
      )}
    </Field>
  )
}
