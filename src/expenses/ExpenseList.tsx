import { useId, useRef, useState } from 'react'
import { Link } from 'react-router'

import { useAccount } from '@/account/useAccount'
import type { components } from '@/api/schema'
import { nameDate } from '@/app/dates'
import { EmptyState } from '@/components/EmptyState'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { Select } from '@/components/ui/select'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { matching } from '@/recurring/matching'
import { RecurringSection } from '@/recurring/RecurringSection'
import { useRecurringList } from '@/recurring/useRecurring'
import { ExpenseFilters } from './ExpenseFilters'
import { ExpenseRow } from './ExpenseRow'
import { countFilters, isSort, sorts, type Sort } from './filters'
import { useExpenses } from './useExpenses'
import { useFilters } from './useFilters'

type Expense = components['schemas']['ExpenseSummaryDTO']

/** What a group spent. Give it the group as `key`, so none of it is kept. */
export function ExpenseList({ groupId }: { groupId: string }) {
  const { filters, change } = useFilters(groupId)
  const list = useExpenses(groupId, filters)
  const recurring = useRecurringList(groupId)
  const repeating = matching(recurring.data ?? [], filters)
  const groupCurrency = useGroup(groupId).group.data?.currency

  const panel = useId()
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const on = countFilters(filters)
  const clear = () => {
    change({
      payer: undefined,
      category: undefined,
      from: undefined,
      to: undefined,
      deleted: undefined,
    })
    // The button that was pressed goes away.
    toggle.current?.focus()
  }

  // Not while the answer to a filter just cleared is still on screen. With the
  // filters open, they stay to be changed.
  const isEmpty = list.data?.total === 0 && !list.isPlaceholderData
  if (isEmpty && on === 0 && !open && recurring.data?.length === 0) {
    return <NoExpenses groupId={groupId} />
  }
  return (
    <section className="px-5 pt-6.5 pb-7.5 md:px-10 md:pt-10 md:pb-15">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3.5">
        <h2 className="text-[1.625rem] leading-tight md:text-[2.125rem]">
          Expenses
        </h2>
        <div className="flex flex-wrap gap-2 max-md:basis-full">
          <Button
            ref={toggle}
            variant="outline"
            aria-expanded={open}
            aria-controls={open ? panel : undefined}
            onClick={() => setOpen(!open)}
          >
            {on > 0 ? `Filters, ${on} on` : 'Filter'}
          </Button>
          <div className="min-w-40 flex-1 md:w-50 md:flex-none">
            <Select
              aria-label="Sort expenses"
              className="h-12 pl-3 text-base"
              value={filters.sort}
              onChange={({ target: { value } }) => {
                if (isSort(value)) change({ sort: value })
              }}
            >
              {Object.entries(sorts).map(([sort, { label }]) => (
                <option key={sort} value={sort}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>
      {open && (
        <ExpenseFilters
          id={panel}
          groupId={groupId}
          filters={filters}
          onChange={change}
          onClear={clear}
        />
      )}
      <RecurringSection
        groupId={groupId}
        groupCurrency={groupCurrency}
        list={recurring}
        shown={repeating}
      />
      {(list.isPending || (isEmpty && recurring.isPending)) && <LoadingRows />}
      {list.isLoadingError && (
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
          Couldn’t load the expenses.
        </Notice>
      )}
      {list.data?.total === 0 && on > 0 && repeating.length === 0 && (
        <EmptyState
          title="No expenses match"
          className="mt-6 min-h-0"
          action={
            <Button variant="outline" onClick={clear}>
              Clear filters
            </Button>
          }
        >
          Turn some filters off, or change them.
        </EmptyState>
      )}
      {list.data && list.data.total > 0 && (
        <div
          aria-busy={list.isPlaceholderData}
          className={list.isPlaceholderData ? 'opacity-60' : undefined}
        >
          <Expenses
            groupId={groupId}
            expenses={list.data.expenses}
            sort={filters.sort}
          />
        </div>
      )}
      {list.isFetchNextPageError && (
        <Notice role="alert" tone="problem" className="mt-5">
          Couldn’t load more expenses. Try again.
        </Notice>
      )}
      <div className="mt-5 flex items-center gap-4.5">
        {list.hasNextPage && !list.isPlaceholderData && (
          <Button
            variant="outline"
            disabled={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            {list.isFetchingNextPage ? 'Loading…' : 'Show more'}
          </Button>
        )}
        {/* Always here, so a screen reader says what a filter leaves. */}
        <p
          role="status"
          className={`${list.data?.total === 0 ? 'sr-only' : ''}`}
        >
          {list.isPlaceholderData
            ? 'Loading…'
            : list.data && describeCount(list.data, on > 0)}
        </p>
      </div>
    </section>
  )
}

function NoExpenses({ groupId }: { groupId: string }) {
  const { canChange, isAdmin } = useGroup(groupId)
  return (
    <section className="px-5 pt-7.5 pb-12 text-[1.0625rem] md:px-10">
      <h2 className="text-[1.625rem] leading-tight md:text-[1.75rem]">
        Nothing here yet
      </h2>
      <p className="mt-2.5">
        {!canChange
          ? 'Nobody added an expense to this group.'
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
    </section>
  )
}

function describeCount(
  { expenses, total }: { expenses: readonly Expense[]; total: number },
  filtered: boolean,
): string {
  if (expenses.length < total) return `${expenses.length} of ${total}`
  const one = total === 1
  return `${total} ${one ? 'expense' : 'expenses'}${filtered ? (one ? ' matches' : ' match') : ''}`
}

type ExpensesProps = {
  groupId: string
  expenses: readonly Expense[]
  sort: Sort
}

/** Under a heading for each day, or under a single one for another order. */
function Expenses({ groupId, expenses, sort }: ExpensesProps) {
  const you = useAccount().data?.id
  const { shapes } = useMembers(groupId)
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
          <ExpenseRow
            key={expense.id}
            expense={expense}
            you={you}
            shapes={shapes}
            showDate={!byDay}
          />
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
