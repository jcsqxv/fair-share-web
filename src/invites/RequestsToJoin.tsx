import { shapeOf } from '@/account/shapes'
import { ApiError } from '@/api/errors'
import { dayInText } from '@/app/dates'
import { Outcome } from '@/components/Outcome'
import { useOutcome } from '@/components/useOutcome'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { firstName } from '@/expenses/draft'
import { describeAdminError } from '@/groups/describeAdminError'
import { useGroup } from '@/groups/useGroup'
import { ListTools } from '@/lists/ListTools'
import { useChoices } from '@/lists/useChoices'
import { describeFound, hasWords, LONG } from '@/lists/words'
import {
  useAnswerRequest,
  useRequestsToJoin,
  type Answer,
  type JoinRequest,
} from './useRequestsToJoin'

type RequestsToJoinProps = {
  groupId: string
  /** Shows one request, or that it no longer waits. */
  only?: string
}

/** The people waiting to be let into a group, for its admins. */
export function RequestsToJoin({ groupId, only }: RequestsToJoinProps) {
  const { group, isAdmin, canChange } = useGroup(groupId)
  const requests = useRequestsToJoin(groupId)
  const { query, tools } = useChoices([], 'asked')
  const hasTools = !only && (requests.data?.length ?? 0) >= LONG
  const waiting = requests.data?.filter(
    ({ id, user }) =>
      (!only || id === only) &&
      (!hasTools || hasWords(query, user.displayName)),
  )
  const [report, tell] = useOutcome()
  const answer = useAnswerRequest(groupId, ({ request, letIn }) =>
    tell(
      `${request.user.displayName} ${letIn ? 'is in' : 'won’t join'}`,
      // Their block goes, and the button with it.
      { takesFocus: true },
    ),
  )
  if (only && group.data && !isAdmin) {
    return <p>Only the group’s admins can answer this.</p>
  }
  return (
    <>
      <Outcome report={report} />
      {only && waiting?.length === 0 && !report.text && !answer.error && (
        <p>This request was already answered or withdrawn.</p>
      )}
      {requests.isLoadingError && (
        <Notice
          role="alert"
          tone="problem"
          className="mb-7 md:px-5"
          action={
            <Button variant="outline" onClick={() => void requests.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn’t load who wants to join.
        </Notice>
      )}
      {answer.error && (
        <Notice role="alert" tone="problem" className="mb-1 md:px-5">
          {describeAnswerError(answer.error, answer.variables)}
        </Notice>
      )}
      {hasTools && (
        <ListTools
          label="Search who wants to join"
          {...tools}
          found={
            waiting &&
            describeFound(waiting.length, ['person', 'people'], query)
          }
        />
      )}
      <ul className="mb-7 grid gap-1 empty:hidden">
        {waiting?.map((request) => (
          <RequestBlock
            key={request.id}
            request={request}
            // Nobody can come into an archived group.
            canLetIn={canChange}
            isBusy={answer.isPending}
            onAnswer={(letIn) => answer.mutate({ request, letIn })}
          />
        ))}
      </ul>
    </>
  )
}

function describeAnswerError(error: Error, answer: Answer | undefined) {
  const isGone =
    error instanceof ApiError &&
    (error.status === 404 ||
      error.status === 409 ||
      error.code === 'INVALID_STATE_TRANSITION')
  return isGone && answer
    ? `${answer.request.user.displayName}’s request was already answered or withdrawn.`
    : describeAdminError(error)
}

type RequestBlockProps = {
  request: JoinRequest
  canLetIn: boolean
  isBusy: boolean
  onAnswer: (letIn: boolean) => void
}

function RequestBlock({
  request: { user, groupName, createdAt },
  canLetIn,
  isBusy,
  onAnswer,
}: RequestBlockProps) {
  const first = firstName(user.displayName)
  return (
    <li className="flex block-waiting flex-wrap items-center gap-x-4 gap-y-3 px-4.5 py-3.5">
      <Avatar shape={shapeOf(user.id)} tone="waiting" className="size-11" />
      <div className="min-w-35 flex-1 wrap-anywhere">
        <p className="text-[1.1875rem] leading-snug font-medium">
          {user.displayName} wants to join
        </p>
        <p>
          Asked {dayInText(createdAt)}
          {!canLetIn && '. Nobody can join an archived group'}
        </p>
      </div>
      <div className="flex min-w-0 flex-wrap gap-x-4 gap-y-2 max-md:basis-full max-md:justify-between">
        {canLetIn && (
          <Button
            className="max-w-full whitespace-normal wrap-anywhere"
            disabled={isBusy}
            onClick={() => onAnswer(true)}
          >
            Let {first} in
          </Button>
        )}
        <ConfirmDialog
          trigger={
            <Button variant="outline" disabled={isBusy}>
              Decline
            </Button>
          }
          title={`Decline ${first}?`}
          description={`${first} won’t join ${groupName}, and we’ll email them that. They can ask again with a working link.`}
          confirmLabel="Decline"
          dismissLabel="Not now"
          destructive
          onConfirm={() => onAnswer(false)}
        />
      </div>
    </li>
  )
}
