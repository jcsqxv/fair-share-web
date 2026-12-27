import { Link } from 'react-router'

import { useAccount } from '@/account/useAccount'
import type { components } from '@/api/schema'
import { nameDate } from '@/app/dates'
import { EmptyState } from '@/components/EmptyState'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { ExpenseRow } from './ExpenseRow'
import { useExpenses } from './useExpenses'

type Expense = components['schemas']['ExpenseSummaryDTO']

/** What a group spent, under a heading for each day. */
export function ExpenseList({ groupId }: { groupId: string }) {
  const { group, canChange } = useGroup(groupId)
  const list = useExpenses(groupId)

  return (
    <section className="px-5 pt-6.5 pb-7.5 md:px-10 md:pt-10 md:pb-15">
      <h2 className="text-[1.625rem] leading-tight md:text-[2.125rem]">
        Expenses{' '}
        {group.data && (
          <span className="ml-1 text-[0.6em] font-semibold tracking-normal">
            in {group.data.currency}
          </span>
        )}
      </h2>
      {list.isPending && <LoadingRows />}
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
      {list.data?.total === 0 && (
        <EmptyState
          title="Nothing here yet"
          className="mt-6"
          action={
            canChange && (
              <Button asChild>
                <Link to={`/groups/${groupId}/expenses/new`}>
                  Add an expense
                </Link>
              </Button>
            )
          }
        >
          {canChange
            ? 'Add the first thing someone paid for.'
            : 'Nobody added an expense to this group.'}
        </EmptyState>
      )}
      {list.data && list.data.total > 0 && (
        <>
          <Days groupId={groupId} expenses={list.data.expenses} />
          {list.isFetchNextPageError && (
            <Notice role="alert" tone="problem" className="mt-5">
              Couldn’t load more expenses. Try again.
            </Notice>
          )}
          <div className="mt-5 flex items-center gap-4.5">
            {list.hasNextPage && (
              <Button
                variant="outline"
                disabled={list.isFetchingNextPage}
                onClick={() => void list.fetchNextPage()}
              >
                {list.isFetchingNextPage ? 'Loading…' : 'Show more'}
              </Button>
            )}
            <p role="status" className="font-semibold">
              {list.hasNextPage
                ? `${list.data.expenses.length} of ${list.data.total}`
                : count(list.data.total)}
            </p>
          </div>
        </>
      )}
    </section>
  )
}

const count = (total: number) =>
  `${total} ${total === 1 ? 'expense' : 'expenses'}`

type DaysProps = { groupId: string; expenses: readonly Expense[] }

function Days({ groupId, expenses }: DaysProps) {
  const you = useAccount().data?.id
  const { shapes } = useMembers(groupId)
  const days = new Map<string, Expense[]>()
  for (const expense of expenses) {
    const ofDay = days.get(expense.expenseDate) ?? []
    days.set(expense.expenseDate, [...ofDay, expense])
  }
  return [...days].map(([date, ofDay]) => (
    <div key={date}>
      <h3 className="mt-6.5 border-b-3 border-foreground pb-2.5 text-[1.0625rem] font-bold tracking-normal md:mt-8.5">
        {nameDate(date)}
      </h3>
      <ul>
        {ofDay.map((expense) => (
          <ExpenseRow
            key={expense.id}
            expense={expense}
            you={you}
            shapes={shapes}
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
      <div aria-hidden="true" className="flex flex-col gap-1">
        <div className="h-16 bg-muted" />
        <div className="h-16 bg-muted" />
        <div className="h-16 bg-muted" />
      </div>
    </div>
  )
}
