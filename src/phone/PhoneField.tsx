import type { FocusEvent } from 'react'

import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { countries, countryOf } from './countries'
import { readAbroad, type PhoneParts } from './phoneNumber'

type PhoneFieldProps = {
  value: PhoneParts
  onValueChange: (value: PhoneParts) => void
  error?: string | undefined
}

/** A country code, and the rest of the number beside it. */
export function PhoneField({ value, onValueChange, error }: PhoneFieldProps) {
  const country = countryOf(value.region)
  const isCountryMissing = Boolean(error) && !country
  // Someone still typing a country code would lose it halfway.
  const settle = ({ target }: FocusEvent<HTMLInputElement>) => {
    const parts = readAbroad(target.value)
    if (parts) onValueChange(parts)
  }
  return (
    // Under each other once the text is too large for one line.
    <div className="flex flex-wrap items-start gap-x-2.5 gap-y-4">
      <Field
        label="Country code"
        error={isCountryMissing && error}
        className="flex-[2_1_8.25rem]"
      >
        {(control) => (
          <div className="relative">
            <Select
              {...control}
              value={value.region}
              onChange={({ target }) =>
                onValueChange({ ...value, region: target.value })
              }
              autoComplete="tel-country-code"
              className="text-transparent forced-colors:text-[CanvasText]"
            >
              <option value="" className="text-foreground">
                Choose one
              </option>
              {countries.map(({ region, name, code }) => (
                <option key={region} value={region} className="text-foreground">
                  {name}, +{code}
                </option>
              ))}
            </Select>
            {/* Drawn over the choice, whose name would be cut off. With forced
                colours the choice itself stays visible. */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-10 left-4 flex items-center overflow-hidden text-[max(16px,var(--text-md))] whitespace-nowrap forced-colors:hidden"
            >
              {country ? `${country.region} +${country.code}` : 'Choose'}
            </span>
          </div>
        )}
      </Field>
      <Field
        label="Phone number, optional"
        error={!isCountryMissing && error}
        className="flex-[3_1_10.5rem]"
      >
        {(control) => (
          <Input
            {...control}
            type="tel"
            autoComplete="tel-national"
            value={value.rest}
            onChange={({ target, nativeEvent }) => {
              const { inputType } = nativeEvent as InputEvent
              const isTyped = /^(insertText|delete)/.test(inputType ?? '')
              const parts = isTyped ? undefined : readAbroad(target.value)
              onValueChange(parts ?? { ...value, rest: target.value })
            }}
            onBlur={settle}
          />
        )}
      </Field>
      {/* The country changed by itself. */}
      <p role="status" className="sr-only">
        {country && `Country code: ${country.name}, +${country.code}`}
      </p>
    </div>
  )
}
