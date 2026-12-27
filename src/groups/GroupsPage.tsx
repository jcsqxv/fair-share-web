import type { ReactNode } from 'react'
import { PlusIcon } from 'lucide-react'
import { Link } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Notice } from '@/components/ui/notice'
import { PendingJoinRequests } from '@/invites/PendingJoinRequests'
import { GroupCard } from './GroupCard'
import { useGroups } from './useGroups'

export function GroupsPage() {
  usePageTitle('Your groups')
  const groups = useGroups()

  return (
    <div className="mx-auto flex w-full max-w-204 flex-col gap-5 sm:gap-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.75rem] leading-tight sm:text-[2.125rem]">
          Your groups
        </h1>
        <Button asChild>
          <Link to="/groups/new">
            <PlusIcon aria-hidden="true" />
            New group
          </Link>
        </Button>
      </div>
      <GroupList groups={groups} requests={<PendingJoinRequests />} />
    </div>
  )
}

type GroupListProps = {
  groups: ReturnType<typeof useGroups>
  /** Goes between the active and the archived groups. */
  requests: ReactNode
}

function GroupList({ groups, requests }: GroupListProps) {
  if (groups.isPending) {
    return (
      <>
        <Card>
          <Loading label="Loading your groups…" />
        </Card>
        {requests}
      </>
    )
  }
  if (groups.isLoadingError) {
    return (
      <>
        <ErrorState
          error={groups.error}
          what="your groups"
          onRetry={() => void groups.refetch()}
        />
        {requests}
      </>
    )
  }
  if (groups.data.length === 0) {
    return (
      <>
        <EmptyState title="No groups yet">
          Create one, or open an invite link someone sent you.
        </EmptyState>
        {requests}
      </>
    )
  }

  const active = groups.data.filter(({ status }) => status === 'ACTIVE')
  const archived = groups.data.filter(({ status }) => status === 'ARCHIVED')
  return (
    <>
      {active.length > 0 && (
        <ul className="flex flex-col gap-3">
          {active.map((group) => (
            <li key={group.id}>
              <GroupCard group={group} />
            </li>
          ))}
        </ul>
      )}
      {requests}
      {archived.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl">Archived</h2>
          <ul className="flex flex-col gap-3">
            {archived.map((group) => (
              <li key={group.id}>
                <GroupCard group={group} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {groups.isFetchNextPageError && (
        <Notice role="alert" tone="problem">
          Couldn’t load more groups. Try again.
        </Notice>
      )}
      {groups.hasNextPage && (
        <Button
          variant="outline"
          className="self-center"
          disabled={groups.isFetchingNextPage}
          onClick={() => void groups.fetchNextPage()}
        >
          {groups.isFetchingNextPage ? 'Loading…' : 'Show more'}
        </Button>
      )}
    </>
  )
}
