import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import { SearchIcon } from 'lucide-react'

import type { Shape } from '@/account/shapes'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { shownAmount } from '@/money/money'
import { refuseTooLarge } from '@/money/refuseTooLarge'
import { useAmountField } from '@/money/useAmountField'
import type { Person, Sums } from './draft'

/** How many people fit on the page without a search. */
const FEW = 7

type RowsProps = {
  people: readonly Person[]
  shapes: ReadonlyMap<string, Shape>
}

type PayerRowsProps = RowsProps & {
  payer: string
  onChange: (payer: string) => void
  /** The id of what explains the question. */
  describedBy: string
}

/** Who paid, out of more people than there is room for buttons. */
export function PayerRows({
  people,
  shapes,
  payer,
  onChange,
  describedBy,
}: PayerRowsProps) {
  const name = useId()
  return (
    <Rows
      legend="Who paid"
      describedBy={describedBy}
      people={people}
      isSearchable
    >
      {(person) => (
        <label className="flex min-h-15 cursor-pointer items-center gap-3.5 text-lg">
          <input
            type="radio"
            name={name}
            checked={person.userId === payer}
            onChange={() => onChange(person.userId)}
            className="size-5.5 shrink-0 accent-ink"
          />
          <PersonLabel person={person} shapes={shapes} isFull />
        </label>
      )}
    </Rows>
  )
}

type EqualRowsProps = RowsProps & {
  currency: string
  included: readonly string[]
  onChange: (included: string[]) => void
  shares: ReadonlyMap<string, number>
  problem: string | undefined
  /** The id of what explains the question. */
  describedBy: string
}

/** Who shares it equally, with what that comes to. */
export function EqualRows({
  people,
  shapes,
  currency,
  included,
  onChange,
  shares,
  problem,
  describedBy,
}: EqualRowsProps) {
  const isMany = people.length > FEW
  return (
    <>
      <Rows
        legend="Shared by"
        describedBy={describedBy}
        people={people}
        isSearchable={isMany}
        actions={
          isMany && (
            <>
              <Button
                type="button"
                variant="outline"
                className="px-4"
                onClick={() => onChange(people.map(({ userId }) => userId))}
              >
                All
              </Button>
              <Button
                type="button"
                variant="outline"
                className="px-4"
                onClick={() => onChange([])}
              >
                None
              </Button>
            </>
          )
        }
      >
        {(person) => {
          const { userId } = person
          const isOn = included.includes(userId)
          return (
            <div className="flex min-h-15 items-center justify-between gap-x-4 flex-wrap">
              <Checkbox
                className="min-w-0 flex-1 basis-[9.5rem]"
                label={
                  <PersonLabel
                    person={person}
                    shapes={shapes}
                    isFull={isMany}
                  />
                }
                checked={isOn}
                onChange={() =>
                  onChange(
                    isOn
                      ? included.filter((id) => id !== userId)
                      : [...included, userId],
                  )
                }
              />
              <span className="ml-auto text-lg">
                {isOn && shownAmount(shares.get(userId) ?? 0, currency)}
              </span>
            </div>
          )
        }}
      </Rows>
      <Check problem={problem} />
    </>
  )
}

type ExactRowsProps = RowsProps & {
  legend: string
  /** What happened to the amounts, such as "shared". */
  done: string
  currency: string
  texts: Readonly<Record<string, string>>
  onChange: (texts: Record<string, string>) => void
  /** With what filled itself in. */
  amounts: ReadonlyMap<string, number>
  /** Who takes what is left. */
  rest: readonly string[]
  total: number
  problem: Sums['problems']['shares']
  /** The id of what explains the question. */
  describedBy: string
}

const names = new Intl.ListFormat('en-GB', { type: 'conjunction' })
const MOST_NAMES = 3

/** An amount for each person. Who has nothing typed shows what is left. */
export function ExactRows({
  legend,
  done,
  people,
  shapes,
  currency,
  texts,
  onChange,
  amounts,
  rest,
  total,
  problem,
  describedBy,
}: ExactRowsProps) {
  const id = useId()
  const isMany = people.length > FEW
  const takers = people.filter(({ userId }) => rest.includes(userId))
  const who =
    takers.length > MOST_NAMES
      ? `${takers.length} people`
      : names.format(takers.map(({ short }) => short))
  const verb = takers.length > 1 ? 'share' : takers[0]?.isYou ? 'take' : 'takes'
  return (
    <>
      <Rows
        legend={legend}
        describedBy={describedBy}
        people={people}
        isSearchable={isMany}
      >
        {(person) => {
          const { userId } = person
          const text = texts[userId] ?? ''
          const filledIn = shownAmount(amounts.get(userId) ?? 0, currency)
          return (
            <div className="flex min-h-16 flex-wrap items-center justify-end gap-x-4 py-1.5">
              <label
                htmlFor={`${id}-${userId}`}
                className="flex min-w-0 flex-[1_1_5.5rem] items-center gap-3.5 text-lg"
              >
                <PersonLabel person={person} shapes={shapes} isFull={isMany} />
              </label>
              <PartInput
                id={`${id}-${userId}`}
                value={text}
                onValueChange={(typed) =>
                  onChange({ ...texts, [userId]: typed })
                }
                currency={currency}
                aria-invalid={problem?.userId === userId || undefined}
                aria-describedby={`${id}-check`}
                placeholder={filledIn}
              />
            </div>
          )
        }}
      </Rows>
      <Check id={`${id}-check`} problem={problem?.text}>
        {total > 0
          ? `All ${shownAmount(total, currency)} ${done}${
              takers.length > 0 && takers.length < people.length
                ? `. ${who} ${verb} the rest`
                : ''
            }`
          : undefined}
      </Check>
    </>
  )
}

type PartInputProps = Omit<ComponentProps<typeof Input>, 'value'> & {
  value: string
  onValueChange: (value: string) => void
  currency: string
  placeholder: string
}

/** What one person paid, or their share. */
function PartInput({
  value,
  onValueChange,
  currency,
  placeholder,
  ...props
}: PartInputProps) {
  const field = useAmountField({
    value,
    onValueChange,
    isRefused: (typed) => refuseTooLarge(typed, value, currency),
  })
  return (
    <Input
      {...props}
      {...field}
      inputMode="decimal"
      autoComplete="off"
      placeholder={placeholder}
      // Room for all of a long one, on a line of its own if need be.
      style={{
        width: `max(9.375rem, ${0.66 * (field.value || placeholder).length + 2.25}rem)`,
      }}
      className="max-w-full text-right"
    />
  )
}

type ListProps = {
  legend: string
  people: readonly Person[]
  isSearchable: boolean
  describedBy?: string
  /** Buttons beside the search. */
  actions?: ReactNode
  children: (person: Person) => ReactNode
}

/** A row for each person. Many of them scroll, with a search above. */
function Rows({
  legend,
  people,
  isSearchable,
  describedBy,
  actions,
  children,
}: ListProps) {
  const [search, setSearch] = useState('')
  const wanted = search.trim().toLowerCase()
  const shown = isSearchable
    ? people.filter(({ name }) => name.toLowerCase().includes(wanted))
    : people
  return (
    <fieldset aria-describedby={describedBy} className="mt-2.5 min-w-0">
      <legend className="sr-only">{legend}</legend>
      {isSearchable && (
        <div className="mb-2.5 flex flex-wrap gap-2 md:flex-nowrap">
          <div className="relative min-w-0 flex-[1_1_8rem]">
            <SearchIcon
              aria-hidden="true"
              className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              aria-label="Search members"
              placeholder="Search members"
              autoComplete="off"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              // Enter would save the whole form.
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.preventDefault()
              }}
              className="h-[max(--spacing(12),2.25em)] pl-12"
            />
          </div>
          {actions}
        </div>
      )}
      <ul
        className={
          people.length > FEW
            ? '-mx-1.5 max-h-90 overflow-y-auto border-y px-1.5'
            : undefined
        }
      >
        {shown.map((person) => (
          <li key={person.userId} className="not-first:border-t">
            {children(person)}
          </li>
        ))}
      </ul>
      {shown.length === 0 && (
        <p role="status" className="py-4 text-muted-foreground">
          Nobody by that name
        </p>
      )}
    </fieldset>
  )
}

type PersonLabelProps = {
  person: Person
  shapes: ReadonlyMap<string, Shape>
  /** The whole name, where there are many people. */
  isFull: boolean
}

function PersonLabel({
  person: { userId, name, short, isYou, left },
  shapes,
  isFull,
}: PersonLabelProps) {
  const shown = isFull ? name : short
  return (
    <>
      <Avatar
        shape={shapes.get(userId)}
        tone={isYou ? 'you' : 'other'}
        className="size-9"
      />
      <span className="min-w-0 wrap-anywhere">
        {left ? `${shown} (left)` : shown}
      </span>
    </>
  )
}

type CheckProps = {
  id?: string
  problem: string | undefined
  children?: string | undefined
}

/** Always here, so that a screen reader says what changes in it. */
function Check({ id, problem, children }: CheckProps) {
  return (
    <p
      id={id}
      role="status"
      className={`mt-3 empty:hidden ${problem ? 'font-medium text-problem-text' : 'text-muted-foreground'}`}
    >
      {problem ?? children}
    </p>
  )
}
