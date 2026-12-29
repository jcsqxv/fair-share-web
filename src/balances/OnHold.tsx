import { useState } from 'react'

import type { components } from '@/api/schema'
import { EntryRow } from '@/components/EntryRow'
import { Section } from '@/components/Section'
import { ShowMore } from '@/components/ShowMore'
import { openOnes, whoObjects } from '@/expenses/describeObjection'
import { useExpense } from '@/expenses/useExpense'
import { formatAmount, shownAmount } from '@/money/money'
import { useHidden } from '@/money/hidden'
import { isLongAmount } from '@/money/isLongAmount'
import { usePeople } from './usePeople'

const STEP = 6

type ExpenseOnHold = components['schemas']['ExpenseOnHoldDTO']

type OnHoldProps = {
  groupId: string
  expenses: readonly ExpenseOnHold[]
  currency: string
}

/** The expenses the balances leave out, all or in part. */
export function OnHold({ groupId, expenses, currency }: OnHoldProps) {
  const [most, setMost] = useState(STEP)
  if (expenses.length === 0) return null
  const shown = expenses.slice(0, most)
  return (
    <Section title="On hold">
      <p className="-mt-2 mb-3.5 text-muted-foreground">
        Not counted above until it’s sorted out.
      </p>
      <ul className="border-b">
        {shown.map((one) => (
          <OnHoldRow
            key={one.expenseId}
            groupId={groupId}
            expense={one}
            currency={currency}
          />
        ))}
      </ul>
      <ShowMore
        shown={shown.length}
        total={expenses.length}
        first={STEP}
        onMore={() => setMost(most + STEP)}
        onLess={() => setMost(STEP)}
      />
    </Section>
  )
}

type OnHoldRowProps = {
  groupId: string
  expense: ExpenseOnHold
  currency: string
}

function OnHoldRow({ groupId, expense, currency }: OnHoldRowProps) {
  const { expenseId, title, amount, objectedBy } = expense
  const { you, shapes, nameOf } = usePeople(groupId)
  useHidden()
  const [first, ...more] = objectedBy
  // The balances don't come with the reason. It's left out until it's there.
  const details = useExpense(
    groupId,
    first && more.length === 0 ? expenseId : undefined,
  )
  const reason =
    details.data &&
    openOnes(details.data).find(({ person }) => person.id === first?.userId)
      ?.reason
  const who = whoObjects(
    objectedBy.map(({ userId, displayName }) => ({
      isYou: userId === you,
      name: nameOf(userId, displayName),
    })),
  )
  return (
    <EntryRow
      to={`/groups/${groupId}/expenses/${expenseId}`}
      avatar={{
        shape: first && shapes.get(first.userId),
        tone: 'waiting',
      }}
      title={title}
      detail={first ? `${who}${reason ? `: “${reason}”` : ''}` : 'On hold'}
      amount={formatAmount(amount, currency)}
      isLong={isLongAmount(shownAmount(amount, currency))}
    />
  )
}
