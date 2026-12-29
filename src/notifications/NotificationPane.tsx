import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { describeFailure } from '@/api/describeFailure'
import { ApiError } from '@/api/errors'
import { momentInText } from '@/app/dates'
import { usePeople } from '@/balances/usePeople'
import { ErrorReference } from '@/components/ErrorReference'
import { Loading } from '@/components/Loading'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { describePaid } from '@/expenses/describePaid'
import { peopleFor } from '@/expenses/draft'
import { ExpenseChanges } from '@/expenses/ExpenseChanges'
import { ExpenseTotal } from '@/expenses/ExpenseTotal'
import { useExpense } from '@/expenses/useExpense'
import { useGroup } from '@/groups/useGroup'
import { RequestsToJoin } from '@/invites/RequestsToJoin'
import { RequireCurrencies } from '@/money/RequireCurrencies'
import { heard } from '@/money/heard'
import { hideIn, useHidden } from '@/money/hidden'
import { PaymentView } from '@/settlements/PaymentView'
import { usePayment } from '@/settlements/usePayment'
import { bringsWords, targetOf } from './kinds'
import type { Notification } from './useNotifications'

type PaneProps = { notification: Notification }

/** What a notification is about, with what can be done about it. */
export function NotificationPane({ notification }: PaneProps) {
  useHidden()
  const { groupId } = notification
  return groupId ? (
    <InGroup notification={notification} groupId={groupId} />
  ) : (
    <Message notification={notification} />
  )
}

type InGroupProps = PaneProps & { groupId: string }

function InGroup({ notification, groupId }: InGroupProps) {
  const { group, isUnavailable } = useGroup(groupId)
  const { resourceType, resourceId } = notification
  if (isUnavailable && group.error) {
    return (
      <Message notification={notification}>
        <Failure
          error={group.error}
          gone="You’re not in this group any more."
          onRetry={() => void group.refetch()}
        />
      </Message>
    )
  }
  if (!group.data) return <Loading label="Loading what it’s about…" />
  if (resourceId && resourceType === 'SETTLEMENT') {
    return (
      <RequireCurrencies>
        <AboutPayment
          notification={notification}
          groupId={groupId}
          paymentId={resourceId}
        />
      </RequireCurrencies>
    )
  }
  if (resourceId && resourceType === 'EXPENSE') {
    return (
      <RequireCurrencies>
        <AboutExpense
          notification={notification}
          groupId={groupId}
          expenseId={resourceId}
        />
      </RequireCurrencies>
    )
  }
  if (resourceId && resourceType === 'JOIN_REQUEST') {
    return (
      <Message notification={notification} hasBody={false}>
        <RequestsToJoin groupId={groupId} only={resourceId} />
        <OpenLink notification={notification} />
      </Message>
    )
  }
  return (
    <Message notification={notification}>
      <OpenLink notification={notification} />
    </Message>
  )
}

function AboutPayment({
  notification,
  groupId,
  paymentId,
}: InGroupProps & { paymentId: string }) {
  const payment = usePayment(groupId, paymentId)
  const group = useGroup(groupId).group.data
  if (payment.isLoadingError) {
    return (
      <Message notification={notification}>
        <Failure
          error={payment.error}
          gone="This payment is no longer there."
          onRetry={() => void payment.refetch()}
        />
      </Message>
    )
  }
  if (!payment.data) return <Loading label="Loading the payment…" />
  return (
    <>
      {bringsWords(notification) && (
        <>
          <p className="mb-3.5 wrap-anywhere text-muted-foreground">
            {heard(hideIn(notification.title))}
            {group && `, in ${group.name}`}
          </p>
          <Words notification={notification} />
        </>
      )}
      <PaymentView
        payment={payment.data}
        onReload={async () => (await payment.refetch()).data}
        isInPane
      />
      <OpenLink notification={notification} />
    </>
  )
}

function AboutExpense({
  notification,
  groupId,
  expenseId,
}: InGroupProps & { expenseId: string }) {
  const expense = useExpense(groupId, expenseId)
  const you = useAccount().data?.id
  const group = useGroup(groupId).group.data
  const { shapes } = usePeople(groupId)
  useHidden()
  if (expense.isLoadingError) {
    return (
      <Message notification={notification}>
        <Failure
          error={expense.error}
          gone="This expense is no longer there."
          onRetry={() => void expense.refetch()}
        />
      </Message>
    )
  }
  if (!expense.data || !group || !you) {
    return <Loading label="Loading the expense…" />
  }
  const { title, payers, splits, deleted } = expense.data
  const people = peopleFor(group.activeMembers, you, [...payers, ...splits])
  const all = { expense: expense.data, people, shapes }
  return (
    <Section title={deleted ? <s>{title}</s> : title}>
      <p className="-mt-2 mb-3.5 wrap-anywhere text-muted-foreground">
        {heard(hideIn(notification.title))}, in {group.name}
      </p>
      <Words notification={notification} />
      <ExpenseTotal
        {...all}
        note={
          deleted
            ? 'Deleted, so it doesn’t count'
            : describePaid(expense.data, people)
        }
        isQuiet={deleted}
        hasShare={!deleted}
      />
      <div className="mt-6">
        <ExpenseChanges {...all} />
      </div>
      <OpenLink notification={notification} />
    </Section>
  )
}

/** What someone wrote, when that is the news. */
function Words({ notification }: PaneProps) {
  if (!bringsWords(notification) || !notification.body) return null
  return (
    <p className="mb-3.5 text-md wrap-anywhere whitespace-pre-line">
      {notification.body}
    </p>
  )
}

type MessageProps = PaneProps & { hasBody?: boolean; children?: ReactNode }

/** The notification's own words, for one without more to show. */
function Message({ notification, hasBody = true, children }: MessageProps) {
  const { title, body, createdAt } = notification
  useHidden()
  return (
    <Section
      title={<span className="wrap-anywhere">{heard(hideIn(title))}</span>}
    >
      {hasBody && body && (
        <p className="mb-2 text-md wrap-anywhere whitespace-pre-line">
          {/* What people wrote stays as they wrote it. */}
          {bringsWords(notification) ? body : heard(hideIn(body))}
        </p>
      )}
      <p className="mb-6 text-muted-foreground">
        Sent {momentInText(createdAt)}
      </p>
      {children}
    </Section>
  )
}

function OpenLink({ notification }: PaneProps) {
  const target = targetOf(notification)
  if (!target) return null
  return (
    <Button asChild variant="outline" className="mt-5">
      <Link to={target.to}>{target.label}</Link>
    </Button>
  )
}

type FailureProps = { error: Error; gone: string; onRetry: () => void }

function Failure({ error, gone, onRetry }: FailureProps) {
  if (
    error instanceof ApiError &&
    (error.status === 403 || error.status === 404)
  ) {
    return <p className="text-md">{gone}</p>
  }
  return (
    <Notice
      role="alert"
      tone="problem"
      className="md:px-5"
      action={
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      }
    >
      {describeFailure(error)}
      <ErrorReference error={error} />
    </Notice>
  )
}
