import type { ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router'

import { describeError } from '@/api/describeError'
import { ApiError } from '@/api/errors'
import { usePageTitle } from '@/app/usePageTitle'
import { ErrorReference } from '@/components/ErrorReference'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PlainPage } from '@/components/PlainPage'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { GroupsLeft } from '@/groups/GroupRoom'
import { mostGroups } from '@/groups/room'
import { useGroupRoom } from '@/groups/useGroupRoom'
import { isLimit, useInvite, useJoin } from './useInvite'

/** What an invite link is for. Joining takes a press, as it uses the link. */
export function InvitePage() {
  const { code = '' } = useParams()
  const invite = useInvite(code)
  const join = useJoin(code)
  const places = useGroupRoom()
  usePageTitle(invite.data ? `Join ${invite.data.groupName}` : 'Join a group')

  // A link can stop working between looking and joining.
  const refusal = whyDead(invite.error) ?? whyDead(join.error)
  if (refusal) return <DeadInvite {...refusal} />
  if (invite.isLoadingError) {
    return (
      <ErrorState
        error={invite.error}
        what="this invite"
        onRetry={() => void invite.refetch()}
      />
    )
  }
  if (!invite.data) return <Loading label="Loading the invite…" />

  const {
    groupId,
    groupFull,
    groupName,
    memberCount,
    memberLimit,
    approvalRequired,
  } = invite.data
  if (groupId) return <Navigate to={`/groups/${groupId}`} replace />
  if (groupFull) {
    return (
      <DeadInvite
        title="This group is full"
        message={
          memberLimit == null
            ? 'This group has no room. Ask an admin to make some.'
            : `A group can have up to ${memberLimit} people. Ask an admin to make room.`
        }
      />
    )
  }

  const action = approvalRequired ? 'Ask to join' : 'Join'
  const isBusy = join.isPending || join.isSuccess
  // Not while joining, as this group may be the one that takes the last place.
  const noRoom = places?.isFull && !isBusy
  return (
    <PlainPage
      title={groupName}
      message={`${memberCount} ${memberCount === 1 ? 'member' : 'members'}. ${
        approvalRequired
          ? 'An admin has to let you in, and we’ll email you when they answer.'
          : 'You’ll be in straight away.'
      }`}
    >
      {join.error && !isBusy && (
        <Notice role="alert" tone="problem" className="mb-6.5 md:px-5">
          {describeJoinError(join.error)}
          <ErrorReference error={join.error} />
        </Notice>
      )}
      {places && (noRoom || places.isNear) && (
        <p className="mb-6.5 text-pretty text-muted-foreground">
          {noRoom ? (
            `${mostGroups(places)}. Leave one, or archive one you run, to join another.`
          ) : (
            <GroupsLeft {...places} />
          )}
        </p>
      )}
      <Actions>
        {noRoom ? (
          <Button asChild size="lg">
            <Link to="/">See your groups</Link>
          </Button>
        ) : (
          <Button size="lg" disabled={isBusy} onClick={() => join.mutate()}>
            {isBusy ? (approvalRequired ? 'Asking…' : 'Joining…') : action}
          </Button>
        )}
        <Button asChild size="lg" variant="outline">
          <Link to="/">Not now</Link>
        </Button>
      </Actions>
    </PlainPage>
  )
}

type Refusal = { title: string; message: string }

/** In our own words, as the API's can have ids in them. */
function whyDead(error: Error | null): Refusal | undefined {
  if (!(error instanceof ApiError)) return undefined
  if (error.code === 'ARCHIVED_GROUP') {
    return {
      title: 'This group is archived',
      message: 'Nobody can join it now. Ask one of its admins to reopen it.',
    }
  }
  if (error.code === 'INVALID_INVITE' || error.status === 404) {
    return {
      title: 'This invite link doesn’t work any more',
      message: 'It ran out, or an admin turned it off. Ask them for a new one.',
    }
  }
}

function describeJoinError(error: Error): string {
  if (!(error instanceof ApiError)) {
    return 'Couldn’t reach FairShare. Check your connection, then try again.'
  }
  if (isLimit(error)) return error.message
  const { title, message } = describeError(error, 'the group')
  return error.status === 429
    ? `${title}. ${message}`
    : 'Something went wrong, so you haven’t joined yet. Try again.'
}

function DeadInvite({ title, message }: Refusal) {
  return (
    <PlainPage isAlert title={title} message={message}>
      <Actions>
        <Button asChild size="lg">
          <Link to="/">Go to Home</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/join">Use another link</Link>
        </Button>
      </Actions>
    </PlainPage>
  )
}

const Actions = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap gap-2.5 max-md:*:grow">{children}</div>
)
