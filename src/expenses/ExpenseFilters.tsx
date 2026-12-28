import { useState, type ComponentProps } from 'react'

import { useAccount } from '@/account/useAccount'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useMembers } from '@/groups/useMembers'
import { ListTools } from '@/lists/ListTools'
import { peopleOptions } from '@/lists/peopleOptions'
import {
  countFilters,
  isDate,
  isSort,
  isSpan,
  sorts,
  spans,
  type Filters,
} from './filters'
import { useCategories } from './useExpenses'

type ExpenseFiltersProps = {
  groupId: string
  filters: Filters
  onChange: (changes: Partial<Filters>) => void
  onClear: () => void
  found: string | undefined
}

export function ExpenseFilters({
  groupId,
  filters,
  onChange,
  onClear,
  found,
}: ExpenseFiltersProps) {
  const you = useAccount().data?.id
  const { members, shapes } = useMembers(groupId)
  const { query = '', payer = '', when = '', from, to, deleted, sort } = filters
  const { categories, category } = withChosen(
    useCategories(groupId).data ?? [],
    filters.category,
  )
  return (
    <ListTools
      label="Search expenses or people"
      query={query}
      onQuery={(text) => onChange({ query: text || undefined })}
      count={countFilters(filters)}
      onClear={onClear}
      found={found}
      filters={[
        {
          label: 'Paid by',
          options: peopleOptions(members.data ?? [], shapes, you),
          value: payer,
          onChange: (value) => onChange({ payer: value || undefined }),
        },
        ...(categories.length > 0
          ? [
              {
                label: 'Category',
                options: [
                  { value: '', label: 'Any' },
                  ...categories.map((name) => ({ value: name, label: name })),
                ],
                value: category,
                onChange: (value: string) =>
                  onChange({ category: value || undefined }),
              },
            ]
          : []),
        {
          label: 'Date',
          options: [
            { value: '', label: 'Any time' },
            ...Object.entries(spans).map(([value, label]) => ({
              value,
              label,
            })),
          ],
          value: when,
          onChange: (value) =>
            onChange({
              when: isSpan(value) ? value : undefined,
              from: undefined,
              to: undefined,
            }),
          children: when === 'dates' && (
            <div className="mt-3 grid max-w-120 gap-4 sm:grid-cols-2">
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
                error={
                  from && to && to < from && 'This is before the first date'
                }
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
          ),
        },
        {
          label: 'Order',
          options: Object.entries(sorts).map(([value, { label }]) => ({
            value,
            label,
          })),
          value: sort,
          onChange: (value) => {
            if (isSort(value)) onChange({ sort: value })
          },
        },
        {
          label: 'Deleted ones',
          options: [
            { value: '', label: 'Hide' },
            { value: '1', label: 'Show' },
          ],
          value: deleted ? '1' : '',
          onChange: (value) => onChange({ deleted: value ? true : undefined }),
        },
      ]}
    />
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
      className="h-[max(--spacing(12),2.25em)] bg-background"
      value={text}
      onChange={({ target: { value } }) => {
        setText(value)
        if (!value) onDate(undefined)
        else if (isDate(value)) onDate(value)
      }}
    />
  )
}
