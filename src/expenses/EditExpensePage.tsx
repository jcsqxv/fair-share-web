import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useAccount } from '@/account/useAccount'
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
import {
  useCanChange,
  useEditExpense,
  useExpense,
  useUndoExpense,
} from './useExpense'
import { useSendPhotos } from './usePhotos'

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
  /** What it was, to go back to. */
  const previous = useRef<ReturnType<typeof toRequest>>(undefined)
  const saved = useRef(false)
  const edit = useEditExpense(id, expenseId, () => {
    saved.current = true
    sendPhotos({
      groupId: id,
      expenseId,
      photos: photos.current,
      withExpense: true,
    })
    const old = previous.current
    tell('Changes saved', old && { undo: () => undo.edited(expenseId, old) })
    if (before?.path === page) goBack()
    else void navigate(page, { replace: true })
  })

  // Saving replaces the whole expense, so a copy from a while ago would undo
  // what others changed since. Later on, a reload mustn't undo what was typed.
  const [start, setStart] = useState<Draft>()
  const people =
    expense.data && group.data && you
      ? peopleFor(group.data.activeMembers, you, [
          ...expense.data.payers,
          ...expense.data.splits,
        ])
      : []
  if (!start && expense.data && people.length > 0 && !expense.isFetching) {
    setStart(draftOf(expense.data, people))
  }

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
          You can’t change this expense. Only the person who added it or an
          admin can, while the group is active.
        </Notice>
      </>
    )
  }

  return (
    <>
      <h1 className="sr-only">Edit expense</h1>
      <ExpenseForm
        groupId={id}
        groupCurrency={group.data.currency}
        start={start}
        people={people}
        shapes={shapes}
        isNew={false}
        saved={saved}
        savedPhotos={expense.data.photos.length}
        isSaving={edit.isPending || edit.isSuccess}
        error={edit.error}
        onSave={(body, chosen) => {
          photos.current = chosen
          previous.current = toRequest(start, people, workOut(start, people))
          edit.mutate(body)
        }}
      />
    </>
  )
}
