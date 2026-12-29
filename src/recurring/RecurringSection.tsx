import { useState } from 'react'

import type { Shape } from '@/account/shapes'
import { useAccount } from '@/account/useAccount'
import type { components } from '@/api/schema'
import { onDate } from '@/app/dates'
import { useIsNew } from '@/app/messages'
import { ErrorReference } from '@/components/ErrorReference'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { EntryRow } from '@/components/EntryRow'
import { payersInOrder } from '@/expenses/whoPaid'
import { useMembers } from '@/groups/useMembers'
import { formatAmount, formatMoney, shownAmount } from '@/money/money'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import { isLongAmount } from '@/money/isLongAmount'
import { asExpense } from './asExpense'
import type { useRecurringList } from './useRecurring'

type Recurring = components['schemas']['RecurringExpenseDTO']

const FEW = 3

type RecurringSectionProps = {
  groupId: string
  groupCurrency: string | undefined
  list: ReturnType<typeof useRecurringList>
  shown: readonly Recurring[]
}

/** What repeats in a group, above the expenses. */
export function RecurringSection({
  groupId,
  groupCurrency,
  list,
  shown,
}: RecurringSectionProps) {
  const you = useAccount().data?.id
  const { shapes } = useMembers(groupId)
  const [isAll, setIsAll] = useState(false)
  if (list.isLoadingError) {
    return (
      <Notice
        role="alert"
        tone="problem"
        className="mt-6"
        action={
          <Button variant="outline" onClick={() => void list.refetch()}>
            Try again
          </Button>
        }
      >
        Couldn’t load the recurring expenses.
        <ErrorReference error={list.error} />
      </Notice>
    )
  }
  if (shown.length === 0) return null
  return (
    <div>
      <h3 className="mt-5.5 mb-2 text-base font-normal tracking-normal text-muted-foreground">
        Recurring
      </h3>
      <ul className="border-b">
        {(isAll ? shown : shown.slice(0, FEW)).map((recurring) => (
          <RecurringRow
            key={recurring.id}
            recurring={recurring}
            groupCurrency={groupCurrency}
            you={you}
            shapes={shapes}
          />
        ))}
      </ul>
      {shown.length > FEW && (
        <div className="mt-4 flex items-center gap-4.5">
          <Button
            variant="outline"
            aria-expanded={isAll}
            onClick={() => setIsAll(!isAll)}
          >
            {isAll ? 'Show less' : 'Show more'}
          </Button>
          {!isAll && (
            <span>
              {FEW} of {shown.length}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

type RecurringRowProps = {
  recurring: Recurring
  groupCurrency: string | undefined
  you: string | undefined
  shapes: ReadonlyMap<string, Shape>
}

function RecurringRow({
  recurring,
  groupCurrency,
  you,
  shapes,
}: RecurringRowProps) {
  const { id, groupId, title, amount, currency, status } = recurring
  const { payers, splits } = asExpense(recurring)
  const isNew = useIsNew(id)
  useHidden()
  const payer = payersInOrder(payers, you)[0]?.userId
  const share = splits.find(({ userId }) => userId === you)?.groupAmount
  const isPaused = status === 'PAUSED'
  const often = recurring.frequency === 'WEEKLY' ? 'Every week' : 'Every month'
  // The rest of the page is in the group's currency.
  const show = currency === groupCurrency ? formatAmount : formatMoney
  return (
    <EntryRow
      isNew={isNew}
      to={`/groups/${groupId}/recurring-expenses/${id}`}
      avatar={{
        shape: payer === undefined ? undefined : shapes.get(payer),
        tone: isPaused ? 'quiet' : payer === you ? 'you' : 'other',
      }}
      title={title}
      detail={
        isPaused
          ? 'Paused'
          : `${often}${recurring.nextDueDate ? `. Next ${onDate(recurring.nextDueDate)}` : ''}`
      }
      amount={show(amount, currency)}
      // By the number, so that nothing moves once it's hidden.
      isLong={isLongAmount(shownAmount(amount, currency))}
    >
      <span className="block text-muted-foreground">
        {share === undefined
          ? 'Not split with you'
          : heard(`Your share ${show(share, currency)}`)}
      </span>
    </EntryRow>
  )
}
