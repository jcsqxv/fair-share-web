import { useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { ApiError } from '@/api/errors'
import { today } from '@/app/dates'
import { usePageTitle } from '@/app/usePageTitle'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { newDraft, peopleFor } from './draft'
import { ExpenseForm } from './ExpenseForm'
import { useAddExpense } from './useExpense'
import { useSendPhoto } from './usePhotos'

export function AddExpensePage() {
  usePageTitle('Add an expense')
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const you = useAccount().data?.id
  const { group, canChange } = useGroup(id)
  const { shapes } = useMembers(id)

  // One for as long as the form is open, even if it changes between tries. A
  // try without an answer may have been saved, and then the API says so
  // instead of adding a second one.
  // It isn't state, as a new one has to count for the submit it comes with.
  const key = useRef('')
  // Goes with the expense once that is saved.
  const receipt = useRef<File>(undefined)
  const sendReceipt = useSendPhoto()
  const add = useAddExpense(id, (expense) => {
    if (receipt.current) {
      sendReceipt.mutate({
        groupId: id,
        expenseId: expense.id,
        photo: receipt.current,
        withExpense: true,
      })
    }
    void navigate(`/groups/${id}/expenses/${expense.id}`, { replace: true })
  })
  const savedEarlier =
    add.error instanceof ApiError && add.error.code === 'IDEMPOTENCY_KEY_REUSED'

  if (!group.data || !you) return <Loading label="Loading the group…" />
  if (!canChange) {
    return (
      <>
        <PageTitle>Add an expense</PageTitle>
        <Notice
          action={
            <Button asChild variant="outline">
              <Link to={`/groups/${id}`}>Back to {group.data.name}</Link>
            </Button>
          }
        >
          This group is archived, so nothing can be added to it.
        </Notice>
      </>
    )
  }

  const { currency, activeMembers } = group.data
  const people = peopleFor(activeMembers, you)
  return (
    <>
      <PageTitle>Add an expense</PageTitle>
      <ExpenseForm
        groupId={id}
        groupCurrency={currency}
        start={newDraft(people, you, currency, today())}
        people={people}
        shapes={shapes}
        isNew
        isSaving={add.isPending || add.isSuccess}
        error={add.error}
        notice={
          savedEarlier && (
            <>
              <span>
                An earlier version of this was saved, so check the expenses
                before you add it again.
              </span>
              <span className="flex flex-wrap gap-2.5">
                <Button asChild variant="outline">
                  <Link to={`/groups/${id}`}>See the expenses</Link>
                </Button>
                {/* Saves the form, now as another expense. */}
                <Button
                  type="submit"
                  variant="outline"
                  onClick={() => {
                    key.current = ''
                  }}
                >
                  Add this one too
                </Button>
              </span>
            </>
          )
        }
        onSave={(body, photo) => {
          receipt.current = photo
          key.current ||= crypto.randomUUID()
          add.mutate({ body, idempotencyKey: key.current })
        }}
      />
    </>
  )
}
