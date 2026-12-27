import { useRef, useState } from 'react'
import { Link, useNavigate, useNavigationType, useParams } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { usePageTitle } from '@/app/usePageTitle'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { draftOf, peopleFor, type Draft } from './draft'
import { ExpenseForm } from './ExpenseForm'
import { useCanChange, useEditExpense, useExpense } from './useExpense'
import { useSendPhoto } from './usePhotos'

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
  const cameFromPage = useNavigationType() === 'PUSH'
  const receipt = useRef<File>(undefined)
  const sendReceipt = useSendPhoto()
  const edit = useEditExpense(id, expenseId, () => {
    if (receipt.current) {
      sendReceipt.mutate({
        groupId: id,
        expenseId,
        photo: receipt.current,
        withExpense: true,
      })
    }
    // Otherwise "Back" on the expense would lead to the expense again.
    void (cameFromPage ? navigate(-1) : navigate(page, { replace: true }))
  })

  // Saving replaces the whole expense, so a copy from a while ago would undo
  // what others changed since. Later on, a reload mustn't undo what was typed.
  const [start, setStart] = useState<Draft>()
  if (!start && expense.data && !expense.isFetching) {
    setStart(draftOf(expense.data))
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

  const { payers, splits, receiptUrl } = expense.data
  return (
    <>
      <PageTitle>Edit expense</PageTitle>
      <ExpenseForm
        groupId={id}
        groupCurrency={group.data.currency}
        start={start}
        people={peopleFor(group.data.activeMembers, you, [
          ...payers,
          ...splits,
        ])}
        shapes={shapes}
        isNew={false}
        hasReceipt={Boolean(receiptUrl)}
        withProof={payers
          .filter(({ proofUrl }) => proofUrl)
          .map(({ userId }) => userId)}
        isSaving={edit.isPending || edit.isSuccess}
        error={edit.error}
        onSave={(body, photo) => {
          receipt.current = photo
          edit.mutate(body)
        }}
      />
    </>
  )
}
