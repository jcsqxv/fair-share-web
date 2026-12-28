import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'
import { useTell } from '@/app/messages'
import { usePageTitle } from '@/app/usePageTitle'
import { useVisited } from '@/app/visited'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { draftOf, peopleFor, type Draft } from '@/expenses/draft'
import { ExpenseForm } from '@/expenses/ExpenseForm'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { asExpense } from './asExpense'
import { nextDateOf, toRecurring, whoLeft, without } from './requests'
import {
  useCanChangeRecurring,
  useEditRecurring,
  useLoadRecurring,
  useRecurring,
  useUndoRecurring,
} from './useRecurring'

type Recurring = components['schemas']['RecurringExpenseDTO']

const STOPPED = 'This has been stopped for good, so it can’t be changed.'

export function EditRecurringPage() {
  usePageTitle('Edit recurring expense')
  const { id = '', recurringId = '' } = useParams()
  const you = useAccount().data?.id
  const { group } = useGroup(id)
  const { shapes } = useMembers(id)
  const recurring = useRecurring(id, recurringId)
  const canChange = useCanChangeRecurring(id, recurring.data)

  // As it was when the form opened, so a reload doesn't undo what was typed.
  // Its version is the one to send: with a later one, what others changed
  // meanwhile would be lost.
  const [start, setStart] = useState<{ draft: Draft; recurring: Recurring }>()

  const page = `/groups/${id}/recurring-expenses/${recurringId}`
  const navigate = useNavigate()
  const { before, goBack } = useVisited()
  const tell = useTell()
  const undo = useUndoRecurring(id, recurringId)
  const heading = useRef<HTMLHeadingElement>(null)
  const saved = useRef(false)
  function leave() {
    if (before?.path === page) goBack()
    else void navigate(page, { replace: true })
  }
  const edit = useEditRecurring(id, recurringId, ({ version }, replaced) => {
    saved.current = true
    // As it was. Someone who left can't go back on it.
    const old =
      group.data &&
      whoLeft(replaced, group.data.activeMembers).length === 0 &&
      without(replaced, [])
    tell(
      'Changes saved',
      old ? { undo: () => undo.edited({ ...old, version }) } : {},
    )
    leave()
  })

  // Only members: the API refuses to go on with anyone who left.
  const people =
    group.data && you ? peopleFor(group.data.activeMembers, you) : []
  function startFrom(one: Recurring) {
    const { frequency, endDate, eachPaidOwnShare } = one
    const expenseDate = nextDateOf(one)
    setStart({
      recurring: one,
      draft: {
        ...draftOf({ ...asExpense(one), expenseDate }, people),
        repeats: frequency,
        endDate: endDate ?? '',
        canBeOwn: eachPaidOwnShare,
      },
    })
  }
  if (!start && recurring.data && people.length > 0 && !recurring.isFetching) {
    startFrom(recurring.data)
  }
  const newest = useLoadRecurring(id, recurringId, (theirs) => {
    // Then there is nothing to start from, and what was typed can stay.
    if (theirs.status === 'ENDED') return
    startFrom(theirs)
    edit.reset()
    setTimeout(() => heading.current?.focus())
  })

  if (recurring.isLoadingError) {
    return (
      <ErrorState
        error={recurring.error}
        what="this recurring expense"
        onRetry={() => void recurring.refetch()}
      />
    )
  }
  if (!recurring.data || !start || !group.data) {
    return <Loading label="Loading the recurring expense…" />
  }
  // Not once it's being saved, or the form would go away with what's in it.
  if (!canChange && edit.isIdle) {
    return (
      <>
        <PageTitle>Edit recurring expense</PageTitle>
        <Notice
          action={
            <Button asChild variant="outline">
              <Link to={page}>Back to the recurring expense</Link>
            </Button>
          }
        >
          {recurring.data.status === 'ENDED'
            ? STOPPED
            : 'You can’t change this. Only the person who set it up or an admin can, while the group is active.'}
        </Notice>
      </>
    )
  }

  const isGone =
    recurring.data.status === 'ENDED' ||
    (edit.error instanceof ApiError &&
      edit.error.code === 'INVALID_STATE_TRANSITION')
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="sr-only">
        Edit recurring expense
      </h1>
      <ExpenseForm
        key={start.recurring.version}
        groupId={id}
        groupCurrency={group.data.currency}
        start={start.draft}
        people={people}
        shapes={shapes}
        isNew={false}
        isRecurring
        saved={saved}
        isSaving={edit.isPending || edit.isSuccess}
        error={edit.error}
        theirs={{
          isLoading: newest.isPending,
          error: newest.error,
          onSee: () => {
            if (!newest.isPending) newest.mutate()
          },
        }}
        gone={
          isGone
            ? {
                reason: STOPPED,
                action: (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      // Nothing typed can be saved, so there is no question.
                      saved.current = true
                      leave()
                    }}
                  >
                    Back to the recurring expense
                  </Button>
                ),
              }
            : undefined
        }
        onSave={(body, _, repeat, anyway) => {
          if (!repeat || newest.isPending) return
          newest.reset()
          edit.mutate({
            // The API keeps a past start date only if it's the one it has.
            toBody: (replaced) => toRecurring(body, repeat, replaced),
            before: anyway ? 'newest' : start.recurring,
          })
        }}
      />
    </>
  )
}
