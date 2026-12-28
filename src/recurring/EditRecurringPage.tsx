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
import { draftOf, peopleFor, type Draft } from '@/expenses/draft'
import { ExpenseForm } from '@/expenses/ExpenseForm'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { asExpense } from './asExpense'
import { nextDateOf, toRecurring, whoLeft, without } from './requests'
import {
  useCanChangeRecurring,
  useEditRecurring,
  useRecurring,
  useUndoRecurring,
} from './useRecurring'

export function EditRecurringPage() {
  usePageTitle('Edit recurring expense')
  const { id = '', recurringId = '' } = useParams()
  const you = useAccount().data?.id
  const { group } = useGroup(id)
  const { shapes } = useMembers(id)
  const recurring = useRecurring(id, recurringId)
  const canChange = useCanChangeRecurring(id, recurring.data)

  // As it was when the form opened, so a reload doesn't undo what was typed.
  const [start, setStart] = useState<{
    draft: Draft
    recurring: NonNullable<typeof recurring.data>
  }>()

  const page = `/groups/${id}/recurring-expenses/${recurringId}`
  const navigate = useNavigate()
  const { before, goBack } = useVisited()
  const tell = useTell()
  const undo = useUndoRecurring(id, recurringId)
  const saved = useRef(false)
  const edit = useEditRecurring(id, recurringId, () => {
    saved.current = true
    // As it was. Someone who left can't go back on it.
    const old =
      start &&
      group.data &&
      whoLeft(start.recurring, group.data.activeMembers).length === 0 &&
      without(start.recurring, [])
    tell('Changes saved', old ? { undo: () => undo.edited(old) } : {})
    if (before?.path === page) goBack()
    else void navigate(page, { replace: true })
  })

  // Only members: the API refuses to go on with anyone who left.
  const people =
    group.data && you ? peopleFor(group.data.activeMembers, you) : []
  if (!start && recurring.data && people.length > 0 && !recurring.isFetching) {
    const { frequency, endDate, eachPaidOwnShare } = recurring.data
    const expenseDate = nextDateOf(recurring.data)
    setStart({
      recurring: recurring.data,
      draft: {
        ...draftOf({ ...asExpense(recurring.data), expenseDate }, people),
        repeats: frequency,
        endDate: endDate ?? '',
        canBeOwn: eachPaidOwnShare,
      },
    })
  }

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
            ? 'This has been stopped for good, so it can’t be changed.'
            : 'You can’t change this. Only the person who set it up or an admin can, while the group is active.'}
        </Notice>
      </>
    )
  }

  return (
    <>
      <h1 className="sr-only">Edit recurring expense</h1>
      <ExpenseForm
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
        onSave={(body, _, repeat) => {
          if (repeat) edit.mutate(toRecurring(body, repeat, start.recurring))
        }}
      />
    </>
  )
}
