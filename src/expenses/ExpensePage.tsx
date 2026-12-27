import { Link, useNavigate, useParams } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'
import { formatDate } from '@/app/dates'
import { usePageTitle } from '@/app/usePageTitle'
import { useVisited } from '@/app/visited'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { Fact, Facts, Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { formatMoney } from '@/money/money'
import { peopleFor, type Person } from './draft'
import { ExpensePayers } from './ExpensePayers'
import { ExpenseReceipt } from './ExpenseReceipt'
import { ExpenseBlocks, ExpenseShares } from './ExpenseShares'
import { ReceiptNotice } from './ReceiptNotice'
import { useCanChange, useDeleteExpense, useExpense } from './useExpense'

type Expense = components['schemas']['ExpenseDetailDTO']

const list = new Intl.ListFormat('en-GB', { type: 'conjunction' })
const rate = new Intl.NumberFormat('en-GB', { maximumSignificantDigits: 6 })

export function ExpensePage() {
  const { id = '', expenseId = '' } = useParams()
  const expense = useExpense(id, expenseId)
  const you = useAccount().data?.id
  const { group: groupQuery, isAdmin } = useGroup(id)
  const group = groupQuery.data
  const { shapes } = useMembers(id)
  const canChange = useCanChange(id, expense.data)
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

  const { title, notes, payers, splits, deleted, createdBy } = expense.data
  const people = peopleFor(group.activeMembers, you, [...payers, ...splits])
  // Anyone who paid may, besides those who can change the rest.
  const canChangeReceipt =
    canChange ||
    (group.status === 'ACTIVE' && payers.some(({ userId }) => userId === you))
  const onReload = async () => (await expense.refetch()).data
  const all = { expense: expense.data, people, shapes }
  return (
    <>
      {!deleted && (
        <ReceiptNotice
          of={{ groupId: id, expenseId }}
          onReload={() => void onReload()}
        />
      )}
      <PageTitle detail={<Origin expense={expense.data} you={you} />}>
        {title}
      </PageTitle>
      {deleted ? (
        <DeletedExpense expense={expense.data} people={people} />
      ) : (
        <>
          <ExpenseBlocks {...all} />
          <div className="flex flex-col gap-10 px-5 pt-7.5 pb-10 md:flex-row md:items-start md:gap-16 md:px-10 md:pt-11 md:pb-16">
            <div className="flex min-w-0 flex-col gap-10 md:flex-2">
              <ExpenseShares {...all} />
              <ExpensePayers
                {...all}
                canChangeProof={(payerId) =>
                  group.status === 'ACTIVE' && (isAdmin || payerId === you)
                }
                onReload={onReload}
              />
              <Conversion expense={expense.data} />
              {notes && (
                <Section title="Notes">
                  <p className="text-lg wrap-anywhere whitespace-pre-line">
                    {notes}
                  </p>
                </Section>
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-10 md:flex-1">
              <ExpenseReceipt
                expense={expense.data}
                canChange={canChangeReceipt}
                onReload={onReload}
              />
              <Section title="Change it">
                {canChange ? (
                  <ChangeExpense
                    groupId={id}
                    expenseId={expenseId}
                    title={title}
                  />
                ) : (
                  <p className="text-[1.0625rem]">
                    {group.status === 'ARCHIVED'
                      ? 'This group is archived, so nothing in it can be changed.'
                      : `Only ${createdBy.displayName}, who added it, or an admin can change this.`}
                  </p>
                )}
              </Section>
            </div>
          </div>
        </>
      )}
    </>
  )
}

/** The category, the date, and who or what added it. */
function Origin({ expense, you }: { expense: Expense; you: string }) {
  const { groupId, category, expenseDate, createdBy, recurringExpenseId } =
    expense
  const by = createdBy.id === you ? 'you' : createdBy.displayName
  return (
    <>
      {[category, formatDate(expenseDate)].filter(Boolean).join(', ')}. Added by{' '}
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
      )}
    </>
  )
}

function Conversion({ expense }: { expense: Expense }) {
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

type DeletedExpenseProps = { expense: Expense; people: readonly Person[] }

const MOST_NAMES = 4

function DeletedExpense({ expense, people }: DeletedExpenseProps) {
  const { payers, splits, splitType, originalCurrency, groupCurrency } = expense
  const names = (on: readonly { userId: string }[], key: 'name' | 'short') => {
    const some = people.filter((person) =>
      on.some(({ userId }) => userId === person.userId),
    )
    return some.length > MOST_NAMES
      ? `${some.length} people`
      : list.format(some.map((person) => person[key]))
  }
  return (
    <div className="flex max-w-3xl flex-col gap-8 px-5 pb-10 md:px-10 md:pb-16">
      <section aria-labelledby="deleted" className="bg-settled p-5">
        <h2 id="deleted" className="text-[2.125rem] leading-none font-bold">
          Deleted
        </h2>
        <p className="mt-2 max-w-[48ch] text-[1.0625rem] leading-snug">
          It doesn’t count in anyone’s balance. It’s kept so you can see what it
          was, and it can’t be brought back.
        </p>
      </section>
      <Section title="What it was">
        <Facts>
          <Fact term="Amount">
            {formatMoney(expense.groupAmount, groupCurrency)}
          </Fact>
          {originalCurrency !== groupCurrency && (
            <Fact term={`Paid in ${originalCurrency}`}>
              {formatMoney(expense.originalAmount, originalCurrency)}
            </Fact>
          )}
          <Fact term="Paid by">
            {names(payers, payers.length === 1 ? 'name' : 'short')}
          </Fact>
          <Fact
            term={
              splitType === 'EQUAL' ? 'Split equally between' : 'Split between'
            }
          >
            {names(splits, 'short')}
          </Fact>
        </Facts>
      </Section>
    </div>
  )
}

type ChangeExpenseProps = { groupId: string; expenseId: string; title: string }

function ChangeExpense({ groupId, expenseId, title }: ChangeExpenseProps) {
  const navigate = useNavigate()
  const { forget } = useVisited()
  const remove = useDeleteExpense(groupId, expenseId, () => {
    forget(`/groups/${groupId}/expenses/${expenseId}`)
    void navigate(`/groups/${groupId}`, { replace: true })
  })
  const refusal =
    remove.error instanceof ApiError && remove.error.status < 500
      ? remove.error
      : undefined
  return (
    <>
      {remove.isError && (
        <Notice role="alert" tone="problem" className="mb-4 md:px-5">
          {refusal?.message ??
            'We can’t tell whether it was deleted. Delete it again to be sure.'}
        </Notice>
      )}
      <div className="flex flex-wrap gap-2.5">
        <Button asChild variant="outline">
          <Link to={`/groups/${groupId}/expenses/${expenseId}/edit`}>Edit</Link>
        </Button>
        <ConfirmDialog
          trigger={
            <Button variant="destructive" disabled={remove.isPending}>
              {remove.isPending ? 'Deleting…' : 'Delete'}
            </Button>
          }
          title={`Delete ${title}?`}
          description="It stops counting in everyone’s balance, and it can’t be brought back."
          confirmLabel="Delete expense"
          destructive
          onConfirm={() => remove.mutate()}
        />
      </div>
    </>
  )
}
