import { Link } from 'react-router'

import { useAccount } from '@/account/useAccount'
import type { components } from '@/api/schema'
import { nameDate } from '@/app/dates'
import { ErrorReference } from '@/components/ErrorReference'
import { ShowMore } from '@/components/ShowMore'
import { Slides } from '@/components/Slides'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { usePeople } from '@/balances/usePeople'
import { useKept } from '@/lists/useKept'
import { describeFound } from '@/lists/words'
import { matching } from '@/recurring/matching'
import { RecurringSection } from '@/recurring/RecurringSection'
import { useRecurringList } from '@/recurring/useRecurring'
import { ExpenseFilters } from './ExpenseFilters'
import { ExpenseRow } from './ExpenseRow'
import {
  countFilters,
  sorts,
  writeFilters,
  type Filters,
  type Sort,
} from './filters'
import { useExpenses, useHasDeleted } from './useExpenses'
import { useFilters } from './useFilters'

type Expense = components['schemas']['ExpenseSummaryDTO']

const PAGE = 20

/** What a group spent. Give it the group as `key`, so none of it is kept. */
export function ExpenseList({ groupId }: { groupId: string }) {
  const { filters, change, replace } = useFilters(groupId)
  const list = useExpenses(groupId, filters)
  const recurring = useRecurringList(groupId)
  const repeating = matching(recurring.data ?? [], filters)
  const groupCurrency = useGroup(groupId).group.data?.currency

  const data = useKept(list.data)
  const isFailed = list.isError && !list.data

  const query = filters.query ?? ''
  const isOn = query !== '' || countFilters(filters) > 0
  // Not while the answer to a filter just cleared is still on screen.
  const isEmpty = list.data?.total === 0 && !list.isPlaceholderData
  if (isEmpty && !isOn && recurring.data?.length === 0) {
    return <NoExpenses groupId={groupId} />
  }
  return (
    <section className="px-5 pt-6.5 pb-7.5 md:px-10 md:pt-10 md:pb-15">
      <h2 className="mb-3.5 text-[min(1.625rem,9vw)] leading-tight md:text-[2.125rem]">
        Expenses
      </h2>
      <ExpenseFilters
        groupId={groupId}
        filters={filters}
        onChange={change}
        onClear={() => replace({ sort: 'newest' })}
        found={
          list.isPlaceholderData || recurring.isPending
            ? 'Searching…'
            : list.data &&
              describeFound(
                list.data.total + repeating.length,
                ['expense', 'expenses'],
                query,
              )
        }
      />
      <RecurringSection
        groupId={groupId}
        groupCurrency={groupCurrency}
        list={recurring}
        shown={repeating}
      />
      {(list.isPending || (isEmpty && recurring.isPending)) && !data && (
        <LoadingRows />
      )}
      {isFailed && (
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
          {data
            ? 'That didn’t work, so these are the expenses from before.'
            : 'Couldn’t load the expenses.'}
          <ErrorReference error={list.error} />
        </Notice>
      )}
      {data && data.total > 0 && (
        <div
          aria-busy={list.isPlaceholderData}
          className={list.isPlaceholderData ? 'opacity-60' : undefined}
        >
          <Expenses
            groupId={groupId}
            expenses={data.rows}
            sort={filters.sort}
          />
          {list.isFetchNextPageError && (
            <Notice role="alert" tone="problem" className="mt-5">
              Couldn’t load more expenses. Try again.
              <ErrorReference error={list.error} />
            </Notice>
          )}
          {list.data && !list.isPlaceholderData && (
            <ShowMore
              shown={data.rows.length}
              total={list.data.total}
              first={PAGE}
              isLoading={list.isFetchingNextPage}
              onMore={() => void list.fetchNextPage()}
              onLess={list.showLess}
            />
          )}
        </div>
      )}
    </section>
  )
}

function NoExpenses({ groupId }: { groupId: string }) {
  const { canChange, isAdmin } = useGroup(groupId)
  const hasDeleted = useHasDeleted(groupId).data
  const deletedOnes: Filters = { deleted: true, sort: 'newest' }
  return (
    <section className="px-5 pt-7.5 pb-12 text-md md:px-10">
      <h2 className="text-[min(1.625rem,9vw)] leading-tight md:text-[1.75rem]">
        Nothing here yet
      </h2>
      <p className="mt-2.5">
        {!canChange
          ? 'There are no expenses in this group.'
          : isAdmin
            ? 'Add the first expense, or invite the people you share with. They can join at any time.'
            : 'Add the first expense.'}
      </p>
      {canChange && (
        <div className="mt-4.5 flex flex-wrap gap-2 max-md:*:w-full">
          <Button asChild size="lg">
            <Link to={`/groups/${groupId}/expenses/new`}>Add expense</Link>
          </Button>
          {isAdmin && (
            <Button asChild size="lg" variant="outline">
              <Link to={`/groups/${groupId}/people`}>Invite people</Link>
            </Button>
          )}
        </div>
      )}
      {/* Last, so that nothing moves when the answer arrives. */}
      {hasDeleted && (
        <Link
          to={{ search: `?${writeFilters(deletedOnes)}` }}
          preventScrollReset
          className="mt-2.5 inline-flex min-h-11 items-center underline underline-offset-4 hover:decoration-2"
        >
          Show deleted expenses
        </Link>
      )}
    </section>
  )
}

type ExpensesProps = {
  groupId: string
  expenses: readonly Expense[]
  sort: Sort
}

/** Under a heading for each day, or under a single one for another order. */
function Expenses({ groupId, expenses, sort }: ExpensesProps) {
  const you = useAccount().data?.id
  const { shapes, nameOf } = usePeople(groupId)
  const byDay = sort === 'newest' || sort === 'oldest'

  const parts = new Map<string, Expense[]>()
  for (const expense of expenses) {
    const heading = byDay ? nameDate(expense.expenseDate) : sorts[sort].label
    parts.set(heading, [...(parts.get(heading) ?? []), expense])
  }
  return [...parts].map(([heading, inPart]) => (
    <div key={heading}>
      <h3 className="mt-5.5 mb-2 text-base font-normal text-muted-foreground tracking-normal">
        {heading}
      </h3>
      <ul className="border-b">
        {inPart.map((expense) => (
          <Slides key={expense.id} name={`expense-${expense.id}`}>
            <ExpenseRow
              expense={expense}
              you={you}
              shapes={shapes}
              nameOf={nameOf}
              showDate={!byDay}
            />
          </Slides>
        ))}
      </ul>
    </div>
  ))
}

function LoadingRows() {
  return (
    <div role="status" className="mt-8.5">
      <span className="sr-only">Loading the expenses…</span>
      <div aria-hidden="true" className="flex animate-waiting flex-col gap-1">
        <div className="h-16 bg-muted" />
        <div className="h-16 bg-muted" />
        <div className="h-16 bg-muted" />
      </div>
    </div>
  )
}
