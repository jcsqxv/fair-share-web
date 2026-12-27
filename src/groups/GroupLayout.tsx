import { Link, useParams } from 'react-router'

import type { components } from '@/api/schema'
import { usePageTitle } from '@/app/usePageTitle'
import { usePlace } from '@/app/place'
import { ErrorState } from '@/components/ErrorState'
import { PageTitle } from '@/components/PageTitle'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { RequireCurrencies } from '@/money/RequireCurrencies'
import { GroupTabs } from './GroupTabs'
import { useGroup } from './useGroup'
import { useMembers } from './useMembers'

const currencyNames = new Intl.DisplayNames('en', { type: 'currency' })

/**
 * Around every page of a group. Its tabs also get the group's name and the tabs on top,
 * which needn't wait for the currencies.
 */
export function GroupLayout() {
  const { id = '' } = useParams()
  const { group, isUnavailable, canChange } = useGroup(id)
  const { isTab } = usePlace()

  if (group.error && isUnavailable) {
    return (
      <ErrorState
        error={group.error}
        what="this group"
        onRetry={() => void group.refetch()}
      />
    )
  }
  if (!isTab) return <RequireCurrencies />
  return (
    // On a phone, "Add expense" covers the bottom of the page.
    <div className={canChange ? 'max-md:pb-20' : undefined}>
      <GroupTitle id={id} />
      <GroupTabs id={id} name={group.data?.name ?? 'Group'} />
      {group.data?.status === 'ARCHIVED' && (
        <Notice>
          This group is archived, so it’s read only. Nothing can be added or
          changed until an admin reactivates it.
        </Notice>
      )}
      <RequireCurrencies />
    </div>
  )
}

function GroupTitle({ id }: { id: string }) {
  const {
    group: { data: group },
    canChange,
  } = useGroup(id)
  const { title } = usePlace()
  usePageTitle(`${title}, ${group?.name ?? 'Group'}`)

  if (!group) {
    // As tall as the name and members, so the page doesn't jump.
    return (
      <div
        role="status"
        className="h-27 px-5 py-4 md:h-35.5 md:px-10 md:py-6.5"
      >
        <span className="sr-only">Loading the group…</span>
        <div className="h-10 w-60 max-w-full bg-settled md:h-13" />
      </div>
    )
  }
  const members = group.activeMembers.length
  return (
    <PageTitle
      actions={
        <div className="flex items-center gap-5 max-md:contents">
          <MemberShapes group={group} />
          {canChange && (
            <Button
              asChild
              // On a phone it stays within reach of the thumb, on the tabs
              // where it's the likely next thing.
              className={`max-md:fixed max-md:right-5 max-md:bottom-5 max-md:z-5 max-md:ring-4 max-md:ring-background ${title === 'Expenses' || title === 'Balances' ? '' : 'max-md:hidden'}`}
            >
              <Link to={`/groups/${id}/expenses/new`}>Add expense</Link>
            </Button>
          )}
        </div>
      }
      detail={
        <>
          {members} {members === 1 ? 'member' : 'members'}, in{' '}
          {currencyNames.of(group.currency)} ({group.currency})
        </>
      }
    >
      {group.name}
    </PageTitle>
  )
}

const MOST_SHAPES = 5

function MemberShapes({
  group,
}: {
  group: components['schemas']['GroupDetailDTO']
}) {
  const { shapes } = useMembers(group.id)
  const others = group.activeMembers.length - MOST_SHAPES
  return (
    <ul aria-label="Members" className="flex gap-1 max-md:hidden">
      {group.activeMembers
        .slice(0, MOST_SHAPES)
        .map(({ userId, displayName }) => (
          <li key={userId} title={displayName}>
            <Avatar
              shape={shapes.get(userId)}
              tone="quiet"
              className="size-12"
            />
            <span className="sr-only">{displayName}</span>
          </li>
        ))}
      {others > 0 && (
        <li className="flex size-12 items-center justify-center bg-muted font-medium">
          +{others}
          <span className="sr-only">&nbsp;more</span>
        </li>
      )}
    </ul>
  )
}
