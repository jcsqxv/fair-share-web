import { useId, useState } from 'react'

import { shapeOf } from '@/account/shapes'
import { ApiError } from '@/api/errors'
import { dayInText } from '@/app/dates'
import { useTell } from '@/app/messages'
import { ErrorReference } from '@/components/ErrorReference'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { firstName } from '@/expenses/draft'
import { describeAdminError } from '@/groups/describeAdminError'
import { room } from '@/groups/room'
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
  const isFull =
    group.data &&
    room(group.data.activeMembers.length, group.data.memberLimit)?.isFull
  const requests = useRequestsToJoin(groupId)
  const { query, tools } = useChoices([], 'asked')
  const hasTools = !only && (requests.data?.length ?? 0) >= LONG
  /** Answered here. Those turned down are only sent a little later. */
  const [answers, setAnswers] = useState<readonly Answer[]>([])
  const forget = (id: string) =>
    setAnswers((all) => all.filter(({ request }) => request.id !== id))
  const own = answers.find(({ request }) => request.id === only)
  const waiting = requests.data?.filter(
    ({ id, user }) =>
      (!only || id === only) &&
      !answers.some(({ request }) => request.id === id) &&
      (!hasTools || hasWords(query, user.displayName)),
  )
  const tell = useTell()
  const answer = useAnswerRequest(
    groupId,
    (given) => {
      if (!given.letIn) return
      setAnswers((all) => [...all, given])
      // Their block goes, and the button with it.
      tell(describe(given), { takesFocus: true })
    },
    (given, error) => {
      if (given.letIn) return
      forget(given.request.id)
      // By now the person may be on another page.
      tell(describeAnswerError(error, given), { isProblem: true, error })
    },
  )
  function decline(request: JoinRequest) {
    const given = { request, letIn: false }
    setAnswers((all) => [...all, given])
    tell(describe(given), {
      takesFocus: true,
      undo: () => forget(request.id),
      send: () => answer.mutate(given),
    })
  }
  if (only && group.data && !isAdmin) {
    return <p>Only the group’s admins can answer this.</p>
  }
  return (
    <>
      {only && waiting?.length === 0 && !answer.error && (
        <p>
          {own
            ? `${describe(own)}.`
            : 'This request was already answered or withdrawn.'}
        </p>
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
          <ErrorReference error={requests.error} />
        </Notice>
      )}
      {answer.error && answer.variables.letIn && (
        <Notice role="alert" tone="problem" className="mb-1 md:px-5">
          {describeAnswerError(answer.error, answer.variables)}
          <ErrorReference error={answer.error} />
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
            isFull={isFull ?? false}
            isBusy={answer.isPending}
            onLetIn={() => answer.mutate({ request, letIn: true })}
            onDecline={() => decline(request)}
          />
        ))}
      </ul>
    </>
  )
}

const describe = ({ request, letIn }: Answer) =>
  `${request.user.displayName} ${letIn ? 'is in' : 'won’t join'}`

/** There was no room, so the request still waits. */
const limits = ['APPROVAL_GROUP_FULL', 'MEMBER_GROUP_LIMIT_REACHED']

function describeAnswerError(error: Error, answer: Answer) {
  if (error instanceof ApiError && limits.includes(error.code))
    return error.message
  const isGone =
    error instanceof ApiError &&
    (error.status === 404 ||
      error.status === 409 ||
      error.code === 'INVALID_STATE_TRANSITION')
  return isGone
    ? `${answer.request.user.displayName}’s request was already answered or withdrawn.`
    : describeAdminError(error)
}

type RequestBlockProps = {
  request: JoinRequest
  canLetIn: boolean
  /** There is no room, so letting in waits for someone to be removed. */
  isFull: boolean
  isBusy: boolean
  onLetIn: () => void
  onDecline: () => void
}

function RequestBlock({
  request: { user, createdAt },
  canLetIn,
  isFull,
  isBusy,
  onLetIn,
  onDecline,
}: RequestBlockProps) {
  const first = firstName(user.displayName)
  const reason = useId()
  const noRoom = canLetIn && isFull
  return (
    <li className="flex block-waiting flex-wrap items-center gap-x-4 gap-y-3 px-4.5 py-3.5">
      <Avatar shape={shapeOf(user.id)} tone="waiting" className="size-11" />
      <div className="min-w-35 flex-1 wrap-anywhere">
        <p className="text-[min(1.1875rem,8.5vw)] leading-snug font-medium">
          {user.displayName} wants to join
        </p>
        <p id={reason}>
          {noRoom ? (
            `The group is full. Remove someone to let ${first} in.`
          ) : (
            <>
              Asked {dayInText(createdAt)}
              {!canLetIn && '. Nobody can join an archived group'}
            </>
          )}
        </p>
      </div>
      <div className="flex min-w-0 flex-wrap gap-x-4 gap-y-2 max-md:basis-full max-md:justify-between">
        {canLetIn && (
          <Button
            className="max-w-full whitespace-normal wrap-anywhere"
            disabled={isBusy || noRoom}
            aria-describedby={noRoom ? reason : undefined}
            onClick={onLetIn}
          >
            Let {first} in
          </Button>
        )}
        <Button variant="outline" disabled={isBusy} onClick={onDecline}>
          Decline
        </Button>
      </div>
    </li>
  )
}
