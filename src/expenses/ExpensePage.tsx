import { useRef, type Ref } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'
import { dateInText, dayInText, formatDate, nameDate } from '@/app/dates'
import { useTell } from '@/app/messages'
import { usePageTitle } from '@/app/usePageTitle'
import { useVisited } from '@/app/visited'
import { usePeople } from '@/balances/usePeople'
import { Comments } from '@/comments/Comments'
import { useComments, type Subject } from '@/comments/useComments'
import { AskBeforeLeaving } from '@/components/AskBeforeLeaving'
import { ErrorReference } from '@/components/ErrorReference'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { Fact, Facts, Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { formatMoney } from '@/money/money'
import { useHidden } from '@/money/hidden'
import { expenseMessage } from '@/sharing/messages'
import { SendMessage } from '@/sharing/SendMessage'
import { useReadByOpening } from '@/notifications/kinds'
import { describePaid } from './describePaid'
import { peopleFor } from './draft'
import { ExpenseChanges } from './ExpenseChanges'
import { ExpensePhotos } from './ExpensePhotos'
import { ExpenseTotal } from './ExpenseTotal'
import { Objections } from './Objections'
import { ObjectToExpense } from './ObjectToExpense'
import { PhotoNotice } from './PhotoNotice'
import { useDrafts } from './useDrafts'
import {
  useCanChange,
  useCanRestore,
  useDeleteExpense,
  useExpense,
  useRestoreExpense,
  useUndoExpense,
} from './useExpense'

type Expense = components['schemas']['ExpenseDetailDTO']

/** What a comment is kept under, beside what is written about objections. */
const COMMENT = 'comment'

const rate = new Intl.NumberFormat('en-GB', { maximumSignificantDigits: 6 })

export function ExpensePage() {
  useHidden()
  const { expenseId } = useParams()
  // Nothing written about one expense may end up at another.
  return <OneExpense key={expenseId} />
}

function OneExpense() {
  const { id = '', expenseId = '' } = useParams()
  const expense = useExpense(id, expenseId)
  const subject: Subject = { kind: 'expense', groupId: id, id: expenseId }
  const comments = useComments(subject)
  const you = useAccount().data?.id
  const { group: groupQuery, isAdmin } = useGroup(id)
  const group = groupQuery.data
  const { shapes, nameOf, nameForAll } = usePeople(id)
  useReadByOpening(
    id,
    { resourceId: expenseId },
    Boolean(expense.data && group && you),
  )
  const canChange = useCanChange(id, expense.data)
  const canRestore = useCanRestore(id, expense.data)
  const navigate = useNavigate()
  const { forget } = useVisited()
  const tell = useTell()
  const undo = useUndoExpense(id)
  const name = expense.data?.title ?? 'The expense'
  const edit = useRef<HTMLAnchorElement>(null)
  const drafts = useDrafts()
  const isGone = useRef(false)
  const remove = useDeleteExpense(id, expenseId, () => {
    isGone.current = true
    forget(`/groups/${id}/expenses/${expenseId}`)
    tell(`${name} deleted`, { undo: () => undo.deleted(expenseId) })
    void navigate(`/groups/${id}`, { replace: true })
  })
  // The button that was pressed is gone, once the page shows it's back.
  const restore = useRestoreExpense(id, expenseId, () => {
    tell(`${name} counts again`)
    setTimeout(() => edit.current?.focus())
  })
  usePageTitle(expense.data?.title ?? 'Expense')

  if (expense.isLoadingError) {
    return (
      <ErrorState
        error={expense.error}
        what="this expense"
        onRetry={() => void expense.refetch()}
      />
    )
  }
  if (!expense.data || !group || !you) {
    return <Loading label="Loading the expense…" />
  }

  const { title, notes, payers, splits, deleted, deletedBy, createdBy } =
    expense.data
  const people = peopleFor(group.activeMembers, you, [...payers, ...splits])
  const isActive = group.status === 'ACTIVE' && !deleted
  // Five links expire together, and one answer renews them all.
  const onReload = async () =>
    (await expense.refetch({ cancelRefetch: false })).data
  const all = { expense: expense.data, people, shapes }
  const problem =
    describeFailure(
      remove.error,
      'We can’t tell whether it was deleted. Delete it again to be sure.',
    ) ??
    describeFailure(
      restore.error,
      'We can’t tell whether it was put back. Try again to be sure.',
    )
  return (
    <>
      <AskBeforeLeaving isChanged={drafts.isChanged} saved={isGone} />
      {problem && (
        <Notice role="alert" tone="problem">
          {problem}
          <ErrorReference error={remove.error ?? restore.error} />
        </Notice>
      )}
      <PhotoNotice expenseId={expenseId} withExpense />
      <PageTitle
        detail={
          <Origin
            expense={expense.data}
            by={nameOf(createdBy.id, createdBy.displayName)}
            // Those who can't change it see why the buttons are missing.
            limits={
              group.status === 'ARCHIVED'
                ? 'This group is archived, so nothing in it can be changed.'
                : canChange || canRestore
                  ? undefined
                  : `Only ${nameOf(createdBy.id, createdBy.displayName)} or an admin can ${deleted ? 'put it back' : 'change it'}.`
            }
          />
        }
        actions={
          canRestore ? (
            <Button
              variant="outline"
              disabled={restore.isPending}
              onClick={() => restore.mutate()}
            >
              {restore.isPending ? 'Putting back…' : 'Put back'}
            </Button>
          ) : (
            !deleted && (
              <div className="flex flex-wrap gap-2">
                <SendMessage
                  trigger={
                    <Button variant="outline" className="px-3.5">
                      Share
                    </Button>
                  }
                  title={`Share “${title}”`}
                  message={expenseMessage(expense.data, group.name, nameForAll)}
                  hint={`Only members of ${group.name} can open the link. Shares of the others aren’t in the message.`}
                />
                {canChange && (
                  <ChangeExpense
                    title={title}
                    editRef={edit}
                    isDeleting={remove.isPending}
                    onDelete={() => {
                      restore.reset()
                      remove.mutate()
                    }}
                  />
                )}
              </div>
            )
          )
        }
      >
        {deleted ? <s>{title}</s> : title}
      </PageTitle>
      <ExpenseTotal
        {...all}
        note={
          deleted
            ? describeDeleted(
                expense.data,
                deletedBy && nameOf(deletedBy.id, deletedBy.displayName),
              )
            : describePaid(expense.data, people)
        }
        isQuiet={deleted}
        hasShare={!deleted}
      />
      <Objections
        {...all}
        groupName={group.name}
        canEdit={canChange}
        drafts={drafts}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-10 px-5 pt-7.5 pb-12 md:px-10 @5xl/page:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @5xl/page:grid-rows-[auto_1fr] @5xl/page:items-start">
        <div className="flex min-w-0 flex-col gap-7">
          <ExpenseChanges {...all} />
          <ObjectToExpense
            expense={expense.data}
            people={people}
            you={you}
            groupName={group.name}
            drafts={drafts}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-10 @5xl/page:row-span-2">
          <Conversion expense={expense.data} />
          {notes && (
            <Section title="Note">
              <p className="text-lg wrap-anywhere whitespace-pre-line">
                {notes}
              </p>
            </Section>
          )}
          <ExpensePhotos
            expense={expense.data}
            canAdd={
              isActive &&
              (canChange || payers.some(({ userId }) => userId === you))
            }
            canRemove={({ addedBy }) =>
              isActive && (isAdmin || addedBy.id === you)
            }
            nameOf={nameOf}
            onReload={onReload}
          />
        </div>
        <Comments
          subject={subject}
          list={comments}
          count={expense.data.commentCount}
          canComment={expense.data.canComment}
          hint={
            expense.data.canObject
              ? 'A comment doesn’t change what you owe. If your part is wrong, use “This isn’t right”.'
              : undefined
          }
          text={drafts.get(COMMENT)?.text ?? ''}
          onTextChange={(text) =>
            drafts.set(COMMENT, { text, version: expense.data.version })
          }
        />
      </div>
    </>
  )
}

/** The API's own words for a refusal, or `unclear` when no answer came. */
function describeFailure(error: Error | null, unclear: string) {
  if (!error) return undefined
  // The API names the group by its id.
  if (error instanceof ApiError && error.code === 'ARCHIVED_GROUP') {
    return 'This group has been archived, so nothing in it can be changed.'
  }
  return error instanceof ApiError && error.status < 500
    ? error.message
    : unclear
}

/** `by` is missing for those deleted before the API kept it. */
const describeDeleted = (
  { deletedAt }: Expense,
  by: string | null | undefined,
) =>
  by
    ? `Deleted by ${by}${deletedAt ? ` ${dayInText(deletedAt)}` : ''}, so it doesn’t count`
    : 'Deleted, so it doesn’t count'

type OriginProps = { expense: Expense; by: string; limits: string | undefined }

/** The category, the date, and who or what added it. */
function Origin({ expense, by, limits }: OriginProps) {
  const { groupId, category, expenseDate, recurringExpenseId } = expense
  return (
    <>
      {category
        ? `${category}, ${dateInText(expenseDate)}`
        : nameDate(expenseDate)}
      . Added by{' '}
      {recurringExpenseId ? (
        <>
          a recurring expense that {by} set up.{' '}
          <Link
            to={`/groups/${groupId}/recurring-expenses/${recurringExpenseId}`}
            className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
          >
            See the recurring expense
          </Link>
        </>
      ) : (
        `${by}.`
      )}{' '}
      {limits}
    </>
  )
}

function Conversion({ expense }: { expense: Expense }) {
  useHidden()
  const { originalCurrency, groupCurrency } = expense
  if (originalCurrency === groupCurrency) return null
  return (
    <Section title={`Paid in ${originalCurrency}`}>
      <Facts>
        <Fact term="Amount">
          {formatMoney(expense.originalAmount, originalCurrency)}
        </Fact>
        <Fact term={`Rate on ${formatDate(expense.rateDate)}`}>
          1 {originalCurrency} = {rate.format(expense.exchangeRate)}{' '}
          {groupCurrency}
        </Fact>
        <Fact term="In this group">
          {formatMoney(expense.groupAmount, groupCurrency)}
        </Fact>
      </Facts>
    </Section>
  )
}

type ChangeExpenseProps = {
  title: string
  editRef: Ref<HTMLAnchorElement>
  isDeleting: boolean
  onDelete: () => void
}

function ChangeExpense({
  title,
  editRef,
  isDeleting,
  onDelete,
}: ChangeExpenseProps) {
  return (
    <>
      <Button asChild variant="outline" className="px-3.5">
        <Link ref={editRef} to="edit">
          Edit
        </Link>
      </Button>
      <ConfirmDialog
        trigger={
          <Button
            variant="destructive"
            className="px-3.5"
            disabled={isDeleting}
          >
            {isDeleting ? 'Deleting…' : 'Delete'}
          </Button>
        }
        title={`Delete ${title}?`}
        description="It stops counting for everyone. You can put it back later."
        confirmLabel="Delete expense"
        dismissLabel="Keep it"
        destructive
        onConfirm={onDelete}
      />
    </>
  )
}
