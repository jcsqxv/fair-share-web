import { Link, useLocation } from 'react-router'

import { describeActivity } from '@/activity/describeActivity'
import { linkTo } from '@/activity/linkTo'
import { useActivity, type Activity } from '@/activity/useActivity'
import { nameDay } from '@/app/dates'
import { usePeople } from '@/balances/usePeople'
import { Avatar } from '@/components/ui/avatar'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import { SideError, SideLoading } from './SideState'

/** The page's own list may have loaded more. */
const MOST = 20

/** The latest of what happened in a group. The same list as its page's. */
export function RecentActivity({ groupId }: { groupId: string }) {
  const { pathname } = useLocation()
  const { group } = useGroup(groupId)
  const { members } = useMembers(groupId)
  const list = useActivity(groupId, {
    query: '',
    type: '',
    actorId: '',
    isOldestFirst: false,
  })
  const page = `/groups/${groupId}/activity`

  if (list.isLoadingError) {
    return (
      <SideError
        error={list.error}
        what="the activity"
        onRetry={() => void list.refetch()}
      />
    )
  }
  if (!list.data || !group.data || members.isPending) {
    return <SideLoading label="Loading the activity…" />
  }
  return (
    <>
      <ul>
        {list.data.rows.slice(0, MOST).map((entry) => (
          <ActivityRow
            key={entry.id}
            entry={entry}
            groupId={groupId}
            currency={group.data.currency}
          />
        ))}
      </ul>
      {pathname !== page && (
        <Link
          to={page}
          className="inline-flex min-h-13 items-center px-4 underline underline-offset-4 -outline-offset-3 hover:decoration-2"
        >
          See all activity
        </Link>
      )}
    </>
  )
}

type ActivityRowProps = { entry: Activity; groupId: string; currency: string }

function ActivityRow({ entry, groupId, currency }: ActivityRowProps) {
  const { you, shapes, nameOf } = usePeople(groupId)
  useHidden()
  const { title, details } = describeActivity(entry, { you, currency, nameOf })
  const to = linkTo(entry, groupId)
  const content = (
    <>
      <Avatar
        shape={shapes.get(entry.actor.id)}
        tone={entry.actor.id === you ? 'you' : 'other'}
        className="size-8"
      />
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span className="line-clamp-2 leading-snug font-medium">
          {heard(title)}
        </span>{' '}
        <span className="line-clamp-2 text-[0.9375rem] leading-snug text-muted-foreground">
          {heard([nameDay(entry.timestamp), ...details.slice(0, 1)].join('. '))}
        </span>
      </span>
    </>
  )
  const row = 'flex min-h-16 items-center gap-3.5 px-4 py-2.5'
  return (
    <li className="border-b">
      {to ? (
        <Link to={to} className={`${row} pressable -outline-offset-3`}>
          {content}
        </Link>
      ) : (
        <div className={row}>{content}</div>
      )}
    </li>
  )
}
