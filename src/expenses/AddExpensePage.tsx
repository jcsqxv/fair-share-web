import { useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { ApiError } from '@/api/errors'
import { onDate, today } from '@/app/dates'
import { useTell } from '@/app/messages'
import { usePageTitle } from '@/app/usePageTitle'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { toRecurring } from '@/recurring/requests'
import { useAddRecurring } from '@/recurring/useRecurring'
import { newDraft, peopleFor } from './draft'
import { ExpenseForm } from './ExpenseForm'
import { useAddExpense, useUndoExpense } from './useExpense'
import { useDropPhotos, useSendPhotos } from './usePhotos'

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
  // They follow the expense once that is saved.
  const photos = useRef<readonly File[]>([])
  const sendPhotos = useSendPhotos()
  const dropPhotos = useDropPhotos()
  const tell = useTell()
  const saved = useRef(false)
  const undo = useUndoExpense(id)
  const add = useAddExpense(id, (expense) => {
    saved.current = true
    sendPhotos({
      groupId: id,
      expenseId: expense.id,
      photos: photos.current,
      withExpense: true,
    })
    tell(`${expense.title} added`, {
      about: expense.id,
      undo: () => {
        dropPhotos(expense.id)
        return undo.added(expense.id)
      },
    })
    void navigate(`/groups/${id}`, { replace: true })
  })
  const addRecurring = useAddRecurring(id, (recurring) => {
    saved.current = true
    const { title, nextDueDate } = recurring
    // The API can't take this one back.
    tell(
      `${title} added.${nextDueDate ? ` Next ${onDate(nextDueDate)}` : ''}`,
      { about: recurring.id },
    )
    void navigate(`/groups/${id}`, { replace: true })
  })
  // Only what was tried last counts, if someone changed their mind.
  const saving = addRecurring.isIdle ? add : addRecurring
  const savedEarlier =
    saving.error instanceof ApiError &&
    saving.error.code === 'IDEMPOTENCY_KEY_REUSED'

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
      <h1 className="sr-only">Add an expense</h1>
      <ExpenseForm
        groupId={id}
        groupCurrency={currency}
        start={newDraft(people, you, currency, today())}
        people={people}
        shapes={shapes}
        isNew
        saved={saved}
        isSaving={saving.isPending || saving.isSuccess}
        error={saving.error}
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
        onSave={(body, chosen, repeat) => {
          photos.current = chosen
          key.current ||= crypto.randomUUID()
          const idempotencyKey = key.current
          if (repeat) {
            addRecurring.mutate({
              body: toRecurring(body, repeat),
              idempotencyKey,
            })
          } else {
            addRecurring.reset()
            add.mutate({ body, idempotencyKey })
          }
        }}
      />
    </>
  )
}
