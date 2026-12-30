import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'
import { nameDate, onDate } from '@/app/dates'
import { useTell } from '@/app/messages'
import { usePageTitle } from '@/app/usePageTitle'
import { useVisited } from '@/app/visited'
import { usePeople } from '@/balances/usePeople'
import { ErrorReference } from '@/components/ErrorReference'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { Fact, Facts, Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { describePaid } from '@/expenses/describePaid'
import { peopleFor } from '@/expenses/draft'
import { ExpenseChanges } from '@/expenses/ExpenseChanges'
import { ExpenseTotal } from '@/expenses/ExpenseTotal'
import { useGroup } from '@/groups/useGroup'
import { useHidden } from '@/money/hidden'
import { useReadByOpening } from '@/notifications/kinds'
import { asExpense } from './asExpense'
import { whoLeft, without } from './requests'
import { describeRepeats, nextDates } from './schedule'
import {
  useCanChangeRecurring,
  useRecurring,
  useRecurringStep,
  useUndoRecurring,
  type Step,
} from './useRecurring'

type Recurring = components['schemas']['RecurringExpenseDTO']

const names = new Intl.ListFormat('en-GB', { type: 'conjunction' })

/** What repeats, shown like the expenses it adds. */
export function RecurringPage() {
  useHidden()
  const { id = '', recurringId = '' } = useParams()
  const recurring = useRecurring(id, recurringId)
  const group = useGroup(id).group.data
  const { you, shapes, nameOf, shortOf } = usePeople(id)
  const canChange = useCanChangeRecurring(id, recurring.data)
  useReadByOpening(
    id,
    { resourceId: recurringId },
    Boolean(recurring.data && group && you),
  )
  const navigate = useNavigate()
  const { forget } = useVisited()
  const tell = useTell()
  const undo = useUndoRecurring(id, recurringId)
  const step = useRecurringStep(
    id,
    recurringId,
    ({ to }, { title, nextDueDate }) => {
      if (to === 'pause') tell(`${title} is paused`, { undo: undo.paused })
      if (to === 'resume') {
        const next = nextDueDate && `. Next ${onDate(nextDueDate)}`
        tell(`${title} is on again${next ?? ''}`)
      }
      if (to !== 'end') return
      // The API can't start it again after this.
      tell(`${title} has stopped`)
      forget(`/groups/${id}/recurring-expenses/${recurringId}`)
      void navigate(`/groups/${id}`, { replace: true })
    },
  )
  usePageTitle(recurring.data?.title ?? 'Recurring expense')

  if (recurring.isLoadingError) {
    return (
      <ErrorState
        error={recurring.error}
        what="this recurring expense"
        onRetry={() => void recurring.refetch()}
      />
    )
  }
  if (!recurring.data || !group || !you) {
    return <Loading label="Loading the recurring expense…" />
  }

  const { title, notes, category, currency, status, createdBy, endDate } =
    recurring.data
  const expense = asExpense(recurring.data)
  const people = peopleFor(group.activeMembers, you, [
    ...expense.payers,
    ...expense.splits,
  ])
  const left =
    status === 'PAUSED' ? whoLeft(recurring.data, group.activeMembers) : []
  const dates = nextDates(recurring.data, 3)
  const by = nameOf(createdBy.id, createdBy.displayName)
  return (
    <>
      {step.isError && (
        <Notice role="alert" tone="problem">
          {describeFailure(step.error, step.variables, left.length === 0)}
          <ErrorReference error={step.error} />
        </Notice>
      )}
      <PageTitle
        detail={
          <>
            {describeState(recurring.data)}{' '}
            {currency !== group.currency &&
              `Each one is converted into ${group.currency} at that day’s rate. `}
            {group.status === 'ARCHIVED'
              ? 'This group is archived, so nothing in it can be changed.'
              : !canChange &&
                status !== 'ENDED' &&
                `Only ${by} or an admin can change it.`}
          </>
        }
        actions={
          canChange && (
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" className="px-3.5">
                <Link to="edit">Edit</Link>
              </Button>
              {/* Without them it can’t start, which is offered below. */}
              {left.length === 0 && (
                <Button
                  variant="outline"
                  className="px-3.5"
                  disabled={step.isPending}
                  onClick={() =>
                    step.mutate({
                      to: status === 'PAUSED' ? 'resume' : 'pause',
                    })
                  }
                >
                  {status === 'PAUSED' ? 'Start again' : 'Pause'}
                </Button>
              )}
              <ConfirmDialog
                trigger={
                  <Button
                    variant="destructive"
                    className="px-3.5"
                    disabled={step.isPending}
                  >
                    Stop for good
                  </Button>
                }
                title={`Stop ${title} for good?`}
                description="Expenses it already added stay."
                confirmLabel="Stop it"
                dismissLabel="Keep it"
                destructive
                onConfirm={() => step.mutate({ to: 'end' })}
              />
            </div>
          )
        }
      >
        {title}
      </PageTitle>
      {left.length > 0 ? (
        <PeopleLeft
          recurring={recurring.data}
          left={left}
          names={left.map(({ id, displayName }) => shortOf(id, displayName))}
          canChange={canChange}
          isPending={step.isPending}
          onTakeOff={(change) => step.mutate({ to: 'resume', change })}
        />
      ) : (
        status === 'PAUSED' &&
        recurring.data.pausedReason &&
        // They are back in the group.
        recurring.data.pausedMembers.length === 0 && (
          <Notice>
            It was paused by FairShare: {recurring.data.pausedReason}
          </Notice>
        )
      )}
      <ExpenseTotal
        expense={expense}
        people={people}
        shapes={shapes}
        note={describePaid(expense, people, 'pays')}
        isQuiet={status !== 'ACTIVE'}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-10 px-5 pt-7.5 pb-12 md:px-10 @5xl/page:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @5xl/page:items-start">
        <div className="flex min-w-0 flex-col gap-10">
          <ExpenseChanges
            title="What it changes each time"
            expense={expense}
            people={people}
            shapes={shapes}
            tense="pays"
          />
          {notes && (
            <Section title="Note">
              <p className="text-lg wrap-anywhere whitespace-pre-line">
                {notes}
              </p>
            </Section>
          )}
        </div>
        <Section title="When">
          <Facts>
            <Fact term="Repeats">{describeRepeats(recurring.data)}</Fact>
            <Fact term="Next">
              {status === 'PAUSED'
                ? 'Paused'
                : status === 'ENDED'
                  ? 'Stopped'
                  : dates.map((date) => (
                      <span key={date} className="block">
                        {nameDate(date)}
                      </span>
                    ))}
            </Fact>
            <Fact term="Stops after">
              {endDate ? nameDate(endDate) : 'It doesn’t'}
            </Fact>
            {category && <Fact term="Category">{category}</Fact>}
          </Facts>
        </Section>
      </div>
    </>
  )
}

function describeState(recurring: Recurring): string {
  if (recurring.status === 'ENDED') {
    return 'Recurring, stopped. The expenses it added stay.'
  }
  if (recurring.status === 'PAUSED') {
    return 'Recurring, paused. Nothing is added until it’s started again, and the dates it misses are skipped.'
  }
  const often = describeRepeats(recurring).replace('Every', 'every')
  const next = recurring.nextDueDate
  return `Recurring, ${often}.${next ? ` Next ${onDate(next)}.` : ''}`
}

/** The API's own words for a refusal, unless they have an id in them. */
function describeFailure(
  error: Error,
  { change }: Step,
  isTakenOff: boolean,
): string {
  const why =
    error instanceof ApiError && error.status < 500
      ? error.code === 'ARCHIVED_GROUP'
        ? 'This group has been archived, so nothing in it can be changed.'
        : error.code === 'EDIT_CONFLICT'
          ? 'Someone changed this meanwhile. Check it, then try again.'
          : / not an active member /.test(error.message)
            ? 'Someone on it isn’t in the group any more.'
            : error.message
      : 'We can’t tell whether that worked. Try again to be sure.'
  return change && isTakenOff
    ? `They were taken off, but it’s still paused. ${why}`
    : why
}

type PeopleLeftProps = {
  recurring: Recurring
  left: ReturnType<typeof whoLeft>
  /** What to call them. */
  names: string[]
  canChange: boolean
  isPending: boolean
  onTakeOff: (change: NonNullable<ReturnType<typeof without>>) => void
}

/** Why it can't go on, with the way to go on without those who left. */
function PeopleLeft({
  recurring,
  left,
  names: short,
  canChange,
  isPending,
  onTakeOff,
}: PeopleLeftProps) {
  const who = names.format(short)
  const them = left.length > 1 ? 'them' : who
  const change = without(recurring, left)
  let action: ReactNode
  if (canChange) {
    action = change ? (
      <Button
        variant="outline"
        // Names can be long.
        className="h-auto min-h-12 max-w-full py-2.5 text-left whitespace-normal"
        disabled={isPending}
        onClick={() => onTakeOff(change)}
      >
        {isPending ? 'Taking off…' : `Take ${them} off and start again`}
      </Button>
    ) : (
      <Button asChild variant="outline">
        <Link to="edit">Change who’s on it</Link>
      </Button>
    )
  }
  return (
    <Notice action={action}>
      {who} left the group, so this can’t go on as it is.
      {!change && ' Someone else has to take over what they paid or owed.'}
    </Notice>
  )
}
