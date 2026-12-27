import { useState, type ComponentProps } from 'react'

import { useAccount } from '@/account/useAccount'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { useMembers } from '@/groups/useMembers'
import { countFilters, isDate, type Filters } from './filters'
import { useCategories } from './useExpenses'

type ExpenseFiltersProps = {
  id: string
  groupId: string
  filters: Filters
  onChange: (changes: Partial<Filters>) => void
  onClear: () => void
}

export function ExpenseFilters({
  id,
  groupId,
  filters,
  onChange,
  onClear,
}: ExpenseFiltersProps) {
  const you = useAccount().data?.id
  const { members } = useMembers(groupId)
  const { payer, from, to, deleted } = filters
  const { categories, category } = withChosen(
    useCategories(groupId).data ?? [],
    filters.category,
  )
  const everyone = (members.data ?? []).toSorted(
    (a, b) => Number(b.userId === you) - Number(a.userId === you),
  )

  return (
    <div id={id} className="mt-3.5 flex flex-col gap-4 bg-muted p-4 md:p-6">
      <div className="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
        <Field label="Paid by">
          {(control) => (
            <Select
              {...control}
              className="bg-background"
              value={payer ?? ''}
              onChange={(event) =>
                onChange({ payer: event.target.value || undefined })
              }
            >
              <option value="">Anyone</option>
              {everyone.map(({ userId, displayName, status }) => (
                <option key={userId} value={userId}>
                  {userId === you
                    ? 'You'
                    : status === 'ACTIVE'
                      ? displayName
                      : `${displayName} (left)`}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {categories.length > 0 && (
          <Field label="Category">
            {(control) => (
              <Select
                {...control}
                className="bg-background"
                value={category}
                onChange={(event) =>
                  onChange({ category: event.target.value || undefined })
                }
              >
                <option value="">Any</option>
                {categories.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field label="From">
          {(control) => (
            <DateInput
              {...control}
              date={from}
              onDate={(date) => onChange({ from: date })}
            />
          )}
        </Field>
        <Field
          label="To"
          error={from && to && to < from && 'This is before the first date'}
        >
          {(control) => (
            <DateInput
              {...control}
              date={to}
              onDate={(date) => onChange({ to: date })}
            />
          )}
        </Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Checkbox
          label="Show deleted ones too"
          checked={deleted ?? false}
          onChange={(event) =>
            onChange({ deleted: event.target.checked || undefined })
          }
        />
        {countFilters(filters) > 0 && (
          <Button variant="outline" onClick={onClear}>
            Clear filters
          </Button>
        )}
      </div>
    </div>
  )
}

/**
 * The categories, and which one is chosen. The address can have one in another
 * case, or one that only deleted expenses use.
 */
function withChosen(names: readonly string[], chosen = '') {
  const same = names.find((name) => name.toLowerCase() === chosen.toLowerCase())
  return chosen && !same
    ? { categories: [...names, chosen], category: chosen }
    : { categories: names, category: same ?? '' }
}

type DateInputProps = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  date: string | undefined
  onDate: (date: string | undefined) => void
}

/** Holds on to a year until it's typed in full: "2" is already the year 2. */
function DateInput({ date = '', onDate, ...props }: DateInputProps) {
  const [text, setText] = useState(date)
  const [last, setLast] = useState(date)
  // Cleared, or changed by something else.
  if (last !== date) {
    setLast(date)
    setText(date)
  }
  return (
    <Input
      {...props}
      type="date"
      max="9999-12-31"
      className="bg-background"
      value={text}
      onChange={({ target: { value } }) => {
        setText(value)
        if (!value) onDate(undefined)
        else if (isDate(value)) onDate(value)
      }}
    />
  )
}
