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
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { draftOf, peopleFor, toRequest, workOut, type Draft } from './draft'
import { ExpenseForm } from './ExpenseForm'
import { describeEditing } from './describeObjection'
import {
  useCanChange,
  useEditExpense,
  useExpense,
  useLoadExpense,
  useUndoExpense,
} from './useExpense'
import { useSendPhotos } from './usePhotos'

type Expense = components['schemas']['ExpenseDetailDTO']

/** What the form starts with. */
type Start = {
  /** Goes with the version to send, so a later copy can't take its place. */
  expense: Expense
  draft: Draft
  photos: readonly File[]
}

export function EditExpensePage() {
  usePageTitle('Edit expense')
  const { id = '', expenseId = '' } = useParams()
  const you = useAccount().data?.id
  const { group } = useGroup(id)
  const { shapes } = useMembers(id)
  const expense = useExpense(id, expenseId)
  const canChange = useCanChange(id, expense.data)

  const page = `/groups/${id}/expenses/${expenseId}`
  const navigate = useNavigate()
  const { before, goBack } = useVisited()
  const photos = useRef<readonly File[]>([])
  const sendPhotos = useSendPhotos()
  const tell = useTell()
  const undo = useUndoExpense(id)
  const heading = useRef<HTMLHeadingElement>(null)
  const saved = useRef(false)
  function leave() {
    if (before?.path === page) goBack()
    else void navigate(page, { replace: true })
  }

  /** Who can be on it, also if a later copy has them no longer. */
  const peopleOn = (one: Expense) =>
    group.data && you
      ? peopleFor(group.data.activeMembers, you, [...one.payers, ...one.splits])
      : []
  const edit = useEditExpense(id, expenseId, ({ version }, old) => {
    saved.current = true
    sendPhotos({
      groupId: id,
      expenseId,
      photos: photos.current,
      withExpense: true,
    })
    const people = peopleOn(old)
    const draft = draftOf(old, people)
    const body = toRequest(draft, people, workOut(draft, people))
    tell('Changes saved', {
      undo: () => undo.edited(expenseId, { ...body, version }),
    })
    leave()
  })

  // Saving replaces the whole expense, so a copy from a while ago would undo
  // what others changed since. Later on, a reload mustn't undo what was typed.
  const [start, setStart] = useState<Start>()
  const startFrom = (one: Expense, chosen: readonly File[] = []) =>
    setStart({
      expense: one,
      draft: draftOf(one, peopleOn(one)),
      photos: chosen,
    })
  if (!start && expense.data && group.data && you && !expense.isFetching) {
    startFrom(expense.data)
  }
  const newest = useLoadExpense(id, expenseId, (theirs) => {
    // Then there is nothing to start from, and what was typed can stay.
    if (theirs.deleted) return
    startFrom(theirs, photos.current)
    edit.reset()
    setTimeout(() => heading.current?.focus())
  })

  if (expense.isLoadingError) {
    return (
      <ErrorState
        error={expense.error}
        what="this expense"
        onRetry={() => void expense.refetch()}
      />
    )
  }
  if (!expense.data || !start || !group.data || !you) {
    return <Loading label="Loading the expense…" />
  }
  // Not once it's being saved, or the form would go away with what's in it.
  if (!canChange && edit.isIdle) {
    return (
      <>
        <PageTitle>Edit expense</PageTitle>
        <Notice
          action={
            <Button asChild variant="outline">
              <Link to={page}>Back to the expense</Link>
            </Button>
          }
        >
          {expense.data.deleted
            ? 'You can’t change this expense, because it has been deleted.'
            : 'You can’t change this expense. Only the person who added it or an admin can, while the group is active.'}
        </Notice>
      </>
    )
  }

  const isGone =
    expense.data.deleted ||
    (edit.error instanceof ApiError && edit.error.code === 'EXPENSE_NOT_FOUND')
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="sr-only">
        Edit expense
      </h1>
      <ExpenseForm
        key={start.expense.version}
        groupId={id}
        groupCurrency={group.data.currency}
        start={start.draft}
        startPhotos={start.photos}
        people={peopleOn(start.expense)}
        shapes={shapes}
        isNew={false}
        saved={saved}
        savedPhotos={expense.data.photos.length}
        isSaving={edit.isPending || edit.isSuccess}
        error={edit.error}
        onHold={describeEditing(start.expense, peopleOn(start.expense))}
        theirs={{
          isLoading: newest.isPending,
          error: newest.error,
          onSee: (chosen) => {
            if (newest.isPending) return
            photos.current = chosen
            newest.mutate()
          },
        }}
        gone={
          isGone
            ? {
                reason:
                  'This expense has been deleted, so it can’t be changed.',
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
                    Back to the expense
                  </Button>
                ),
              }
            : undefined
        }
        onSave={(body, chosen, _, anyway) => {
          if (newest.isPending) return
          newest.reset()
          photos.current = chosen
          edit.mutate({ body, before: anyway ? 'newest' : start.expense })
        }}
      />
    </>
  )
}
