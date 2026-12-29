import type { ReactNode } from 'react'
import { ChevronRightIcon } from 'lucide-react'
import { Link, useParams } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { ApiError } from '@/api/errors'
import { nameDay } from '@/app/dates'
import { usePageTitle } from '@/app/usePageTitle'
import { usePeople } from '@/balances/usePeople'
import { ErrorReference } from '@/components/ErrorReference'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { ShowMore } from '@/components/ShowMore'
import { Slides } from '@/components/Slides'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { useMembers } from '@/groups/useMembers'
import { ListTools } from '@/lists/ListTools'
import { peopleOptions } from '@/lists/peopleOptions'
import { useChoices } from '@/lists/useChoices'
import { useKept } from '@/lists/useKept'
import { describeFound } from '@/lists/words'
import { describeActivity } from './describeActivity'
import { useActivity, type Activity } from './useActivity'

const PAGE = 20

const showFilter = {
  name: 'show',
  label: 'Show',
  options: [
    { value: '', label: 'Everything' },
    { value: 'EXPENSE', label: 'Expenses' },
    { value: 'RECURRING_EXPENSE', label: 'Recurring expenses' },
    { value: 'SETTLEMENT', label: 'Payments' },
    { value: 'MEMBER', label: 'Members' },
    { value: 'JOIN_REQUEST', label: 'Requests to join' },
    { value: 'INVITE', label: 'Invite links' },
    { value: 'GROUP', label: 'Group details' },
  ],
}

/** Without what the API only shows to admins. */
const memberFilter = {
  ...showFilter,
  options: showFilter.options.filter(
    ({ value }) => value !== 'JOIN_REQUEST' && value !== 'INVITE',
  ),
}

const orderFilter = {
  name: 'sort',
  label: 'Order',
  options: [
    { value: '', label: 'Newest' },
    { value: 'oldest', label: 'Oldest' },
  ],
}

/** Everything that changed in a group, for its members. */
export function ActivityPage() {
  const { id = '' } = useParams()
  const { group, isAdmin } = useGroup(id)
  const account = useAccount()
  usePageTitle(`Activity, ${group.data?.name ?? 'Group'}`)

  // Without it, an admin would look like anyone else.
  if (account.isLoadingError) {
    return (
      <ErrorState
        error={account.error}
        what="the activity"
        onRetry={() => void account.refetch()}
      />
    )
  }
  if (!group.data || !account.data) {
    return <Loading label="Loading the activity…" />
  }
  return (
    <>
      <PageTitle>Activity</PageTitle>
      <div key={id} className="px-5 pt-1.5 pb-12 md:px-10">
        <Feed groupId={id} currency={group.data.currency} isAdmin={isAdmin} />
      </div>
    </>
  )
}

type FeedProps = { groupId: string; currency: string; isAdmin: boolean }

function Feed({ groupId, currency, isAdmin }: FeedProps) {
  const { you, shapes, nameOf } = usePeople(groupId)
  const { members } = useMembers(groupId)
  const { query, values, tools } = useChoices([
    isAdmin ? showFilter : memberFilter,
    {
      name: 'person',
      label: 'Done by',
      options: peopleOptions(members.data ?? [], shapes, you),
      isLoading: members.isPending,
    },
    orderFilter,
  ])
  const list = useActivity(groupId, {
    query,
    type: values.show ?? '',
    actorId: values.person ?? '',
    isOldestFirst: values.sort === 'oldest',
  })
  const data = useKept(list.data)

  // They were in the group when it was loaded.
  if (list.error instanceof ApiError && list.error.code === 'ACCESS_DENIED') {
    return (
      <EmptyState title="Only members can see this">
        You’re not in this group any more.
      </EmptyState>
    )
  }
  return (
    <>
      <ListTools
        label="Search activity or people"
        {...tools}
        found={
          list.isPlaceholderData
            ? 'Searching…'
            : list.data &&
              describeFound(list.data.total, ['change', 'changes'], query)
        }
      />
      {list.isPending && !data && (
        <div role="status">
          <span className="sr-only">Loading the activity…</span>
          <div aria-hidden="true" className="grid animate-waiting gap-1">
            <div className="h-19 bg-muted" />
            <div className="h-19 bg-muted" />
            <div className="h-19 bg-muted" />
          </div>
        </div>
      )}
      {list.isError && !list.data && (
        <Notice
          role="alert"
          tone="problem"
          className="mb-4"
          action={
            <Button variant="outline" onClick={() => void list.refetch()}>
              Try again
            </Button>
          }
        >
          {data
            ? 'That didn’t work, so these are the changes from before.'
            : 'Couldn’t load the activity.'}
          <ErrorReference error={list.error} />
        </Notice>
      )}
      <ul
        aria-busy={list.isPlaceholderData}
        className={`border-b empty:hidden ${list.isPlaceholderData ? 'opacity-60' : ''}`}
      >
        {data?.rows.map((entry) => (
          <Slides key={entry.id}>
            <ActivityRow
              entry={entry}
              to={linkTo(entry, groupId)}
              {...describeActivity(entry, { you, currency, nameOf })}
            >
              <Avatar
                shape={shapes.get(entry.actor.id)}
                tone={entry.actor.id === you ? 'you' : 'other'}
                className="size-11"
              />
            </ActivityRow>
          </Slides>
        ))}
      </ul>
      {list.isFetchNextPageError && (
        <Notice role="alert" tone="problem" className="mt-4">
          Couldn’t load more of the activity. Try again.
          <ErrorReference error={list.error} />
        </Notice>
      )}
      {list.data && !list.isPlaceholderData && (
        <ShowMore
          shown={data?.rows.length ?? 0}
          total={list.data.total}
          first={PAGE}
          isLoading={list.isFetchingNextPage}
          onMore={() => void list.fetchNextPage()}
          onLess={list.showLess}
        />
      )}
    </>
  )
}

/** The page of what it was about, when that has one. */
function linkTo({ resourceType, resourceId }: Activity, groupId: string) {
  const parts: Partial<Record<Activity['resourceType'], string>> = {
    EXPENSE: 'expenses',
    SETTLEMENT: 'settlements',
    RECURRING_EXPENSE: 'recurring-expenses',
  }
  const part = parts[resourceType]
  return part && `/groups/${groupId}/${part}/${resourceId}`
}

type ActivityRowProps = ReturnType<typeof describeActivity> & {
  entry: Activity
  to: string | undefined
  /** The shape of whoever did it. */
  children: ReactNode
}

function ActivityRow({
  entry,
  to,
  title,
  details,
  children,
}: ActivityRowProps) {
  const content = (
    <>
      {children}
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span className="block text-lg leading-[1.3] font-medium">{title}</span>{' '}
        <span className="block text-muted-foreground">
          {[nameDay(entry.timestamp), ...details].join('. ')}
        </span>
      </span>
    </>
  )
  const row = 'flex min-h-19 items-center gap-4 py-2.5'
  return (
    <li className="border-t">
      {to ? (
        <Link to={to} className={`${row} pressable`}>
          {content}
          <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0" />
        </Link>
      ) : (
        <div className={row}>{content}</div>
      )}
    </li>
  )
}
