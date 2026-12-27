import { Link } from 'react-router'

import { useAccount } from '@/account/useAccount'
import { usePageTitle } from '@/app/usePageTitle'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { PendingJoinRequests } from '@/invites/PendingJoinRequests'
import { ArchivedGroup, GroupTile } from './GroupTile'
import { useGroups } from './useGroups'

export function GroupsPage() {
  usePageTitle('Your groups')
  const groups = useGroups()
  const active = groups.data?.filter(({ status }) => status === 'ACTIVE') ?? []
  const archived =
    groups.data?.filter(({ status }) => status === 'ARCHIVED') ?? []

  return (
    <>
      {groups.isLoadingError ? (
        <ErrorState
          error={groups.error}
          what="your groups"
          onRetry={() => void groups.refetch()}
        />
      ) : (
        <PageTitle
          actions={
            // Without groups, the first block has this button.
            groups.data?.length !== 0 && (
              <Button asChild className="max-md:grow">
                <Link to="/groups/new">New group</Link>
              </Button>
            )
          }
        >
          Your groups
        </PageTitle>
      )}
      {groups.isPending && <Loading label="Loading your groups…" />}
      {groups.data?.length === 0 && <FirstGroup />}
      {active.length > 0 && (
        <ul className="flex flex-wrap gap-1">
          {active.map((group) => (
            <li
              key={group.id}
              className={`min-w-0 grow basis-full ${group.yourBalance === 0 ? '' : 'md:basis-[calc(50%-2px)]'}`}
            >
              <GroupTile
                group={group}
                beside={active
                  .filter(({ currency }) => currency === group.currency)
                  .map(({ yourBalance }) => yourBalance)}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-x-16 gap-y-9 px-5 pt-7 pb-10 empty:hidden md:px-10 md:pt-11 md:pb-16">
        <PendingJoinRequests />
        {archived.length > 0 && (
          <section className="min-w-0 flex-[1_1_18rem]">
            <h2 className="mb-3.5 text-[1.375rem] md:text-[1.625rem]">
              Archived
            </h2>
            <ul>
              {archived.map((group) => (
                <li key={group.id}>
                  <ArchivedGroup group={group} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {groups.isFetchNextPageError && (
        <Notice role="alert" tone="problem">
          Couldn’t load more groups. Try again.
        </Notice>
      )}
      {groups.hasNextPage && (
        <div className="px-5 py-5 md:px-10">
          <Button
            variant="outline"
            disabled={groups.isFetchingNextPage}
            onClick={() => void groups.fetchNextPage()}
          >
            {groups.isFetchingNextPage ? 'Loading…' : 'Show more'}
          </Button>
        </div>
      )}
    </>
  )
}

function FirstGroup() {
  const name = useAccount().data?.displayName
  return (
    <div className="flex flex-wrap gap-1">
      <section className="relative flex min-h-90 min-w-0 flex-[1.6_1_30rem] flex-col justify-between gap-6 overflow-hidden block-you p-5 max-md:basis-full md:min-h-130 md:p-10">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          className="absolute right-0 bottom-0 h-full fill-you-shape"
        >
          <path d="M0 100A100 100 0 0 1 100 0V100Z" />
        </svg>
        <p className="relative text-xl font-bold wrap-anywhere md:text-2xl">
          {name ? `Hello, ${name}` : 'Hello'}
        </p>
        <div className="relative">
          <h2 className="text-[min(4rem,14vw)] leading-[0.96] font-black tracking-[-0.04em] md:text-[min(5.75rem,7vw)]">
            Make your first group
          </h2>
          <p className="mt-4 mb-5.5 max-w-[34ch] text-lg md:text-xl">
            A flat, a trip, a Friday lunch. Anything you pay for together.
          </p>
          <Button asChild size="lg" variant="light">
            <Link to="/groups/new">New group</Link>
          </Button>
        </div>
      </section>
      <EmptyState
        title="Got an invite link?"
        className="flex-[1_1_18rem] max-md:basis-full"
      >
        Open it and you’re in, or waiting for an admin to say yes.
      </EmptyState>
    </div>
  )
}
