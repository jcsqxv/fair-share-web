import { useState } from 'react'

import type { Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import { Section } from '@/components/Section'
import { ShowMore } from '@/components/ShowMore'
import { Avatar } from '@/components/ui/avatar'
import { formatAmount, shownAmount } from '@/money/money'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import { changesOf, describeChange } from './changes'
import type { Tense } from './describePaid'
import type { Person } from './draft'
import { openOnes } from './describeObjection'

const STEP = 8

type Expense = components['schemas']['ExpenseDetailDTO']

type ExpenseChangesProps = {
  title?: string
  expense: Pick<Expense, 'groupCurrency'> &
    Partial<Pick<Expense, 'deleted' | 'objections'>> &
    Parameters<typeof changesOf>[0]
  tense?: Tense
  people: readonly Person[]
  shapes: ReadonlyMap<string, Shape>
}

/** What each person gets back or owes because of an expense, and why. */
export function ExpenseChanges({
  title = 'What it changes',
  tense,
  expense,
  people,
  shapes,
}: ExpenseChangesProps) {
  const [most, setMost] = useState(STEP)
  const { deleted, groupCurrency } = expense
  useHidden()
  const changes = changesOf(expense, people)
  const shown = changes.slice(0, most)
  const objectors = new Set(
    openOnes({ objections: expense.objections ?? [] }).map(
      ({ person }) => person.id,
    ),
  )
  return (
    <Section title={title}>
      <ul className="border-b">
        {shown.map((change) => {
          const { userId, short, isYou, left } = change.person
          const { label, reason } = deleted
            ? {
                label: left ? `${short} (left)` : short,
                reason: 'It doesn’t count',
              }
            : describeChange(
                change,
                groupCurrency,
                tense,
                objectors.has(userId),
              )
          const net = deleted
            ? 0
            : Math.abs(change.isOnHold ? change.netOnHold : change.net)
          const amount = formatAmount(net, groupCurrency)
          // Beside one this long, a phone has no room left for the words.
          const isLong = shownAmount(net, groupCurrency).length > 10
          return (
            <li
              key={userId}
              className="flex min-h-19 items-center gap-x-4 gap-y-1.5 border-t py-2.5 flex-wrap"
            >
              <Avatar
                shape={shapes.get(userId)}
                tone={
                  change.isOnHold && !deleted
                    ? 'waiting'
                    : isYou
                      ? 'you'
                      : 'other'
                }
                className="size-11"
              />
              <span className="min-w-0 flex-1 wrap-anywhere basis-[3.5rem]">
                <span className="block text-lg leading-[1.3] font-medium">
                  {label}
                </span>{' '}
                <span className="block text-muted-foreground">
                  {heard(reason)}
                </span>
              </span>{' '}
              <span
                className={`ml-auto max-w-full shrink-0 text-xl font-medium wrap-anywhere ${isLong ? 'max-md:basis-full max-md:pl-15' : ''}`}
              >
                {heard(amount)}
              </span>
            </li>
          )
        })}
      </ul>
      <ShowMore
        shown={shown.length}
        total={changes.length}
        first={STEP}
        onMore={() => setMost(most + STEP)}
        onLess={() => setMost(STEP)}
      />
    </Section>
  )
}
