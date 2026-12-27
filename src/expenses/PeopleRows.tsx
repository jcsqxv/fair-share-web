import { useId } from 'react'

import type { Shape } from '@/account/shapes'
import { Avatar } from '@/components/ui/avatar'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { formatAmount, formatMoney, toAmountText } from '@/money/money'
import type { Person, Sums } from './draft'

type Shapes = ReadonlyMap<string, Shape>
type RowsProps = {
  people: readonly Person[]
  shapes: Shapes
  currency: string
  /** What is wrong with these amounts, if anything. */
  problem: Sums['problem']
}

type EqualRowsProps = RowsProps & {
  included: readonly string[]
  onChange: (included: string[]) => void
  shares: ReadonlyMap<string, number>
}

/** Who shares it equally, with what that comes to. */
export function EqualRows({
  people,
  shapes,
  currency,
  problem,
  included,
  onChange,
  shares,
}: EqualRowsProps) {
  const amounts = [...shares.values()]
  const isEven = amounts.every((amount) => amount === amounts[0])
  const count = shares.size
  const between =
    count === people.length && count > 1
      ? `all ${count}`
      : count === 1
        ? '1 person'
        : `${count} people`

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Split between</legend>
      {people.map((person) => {
        const { userId } = person
        const isOn = included.includes(userId)
        return (
          <div
            key={userId}
            className="flex min-h-15 items-center justify-between gap-4 border-t"
          >
            <Checkbox
              className="min-w-0 flex-1"
              label={<PersonLabel person={person} shapes={shapes} />}
              checked={isOn}
              onChange={() =>
                onChange(
                  isOn
                    ? included.filter((id) => id !== userId)
                    : [...included, userId],
                )
              }
            />
            <span className={`text-lg ${isOn ? 'font-bold' : 'font-medium'}`}>
              {isOn
                ? formatAmount(shares.get(userId) ?? 0, currency)
                : 'Not in it'}
            </span>
          </div>
        )
      })}
      <Check problem={problem?.short}>
        {amounts[0]
          ? `Between ${between}${
              isEven
                ? `, ${formatMoney(amounts[0], currency)} each.`
                : ', as evenly as it goes.'
            }`
          : ''}
      </Check>
    </fieldset>
  )
}

type ExactRowsProps = RowsProps & {
  legend: string
  texts: Readonly<Record<string, string>>
  onChange: (texts: Record<string, string>) => void
  total: number
}

/** An amount for each person, and what is left to assign. */
export function ExactRows({
  legend,
  people,
  shapes,
  currency,
  problem,
  texts,
  onChange,
  total,
}: ExactRowsProps) {
  const id = useId()
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2.5 text-[0.9375rem] leading-snug font-semibold">
        {legend}
      </legend>
      {people.map((person) => {
        const { userId } = person
        return (
          <div
            key={userId}
            className="flex min-h-17 items-center justify-between gap-4 border-t"
          >
            <label
              htmlFor={`${id}-${userId}`}
              className="flex min-w-0 flex-1 items-center gap-3.5 text-lg font-semibold"
            >
              <PersonLabel person={person} shapes={shapes} />
            </label>
            <Input
              id={`${id}-${userId}`}
              value={texts[userId] ?? ''}
              onChange={(event) =>
                onChange({ ...texts, [userId]: event.target.value })
              }
              aria-invalid={problem?.userId === userId || undefined}
              aria-describedby={
                problem?.userId === userId ? `${id}-check` : undefined
              }
              inputMode="decimal"
              autoComplete="off"
              placeholder={toAmountText(0, currency)}
              className="w-33 shrink-0 text-right font-bold"
            />
          </div>
        )
      })}
      <Check id={`${id}-check`} problem={problem?.short}>
        {total > 0 && !problem
          ? `Adds up to ${formatMoney(total, currency)}.`
          : ''}
      </Check>
    </fieldset>
  )
}

type PersonLabelProps = { person: Person; shapes: Shapes }

function PersonLabel({ person, shapes }: PersonLabelProps) {
  const { userId, name, isYou, left } = person
  return (
    <>
      <Avatar
        shape={shapes.get(userId)}
        tone={isYou ? 'you' : 'other'}
        className="size-9 shrink-0"
      />
      <span className="min-w-0 wrap-anywhere">
        {left ? `${name} (left)` : name}
      </span>
    </>
  )
}

type CheckProps = {
  id?: string
  problem: string | undefined
  children: string
}

/** Always here, so that a screen reader says what changes in it. */
function Check({ id, problem, children }: CheckProps) {
  return (
    <p
      id={id}
      role="status"
      className={`flex min-h-12 items-center font-semibold ${problem ? 'block-problem py-2 pr-5 pl-5 font-bold' : 'border-t'}`}
    >
      {problem ?? children}
    </p>
  )
}
