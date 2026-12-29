import { ViewTransition } from 'react'
import { Link, useParams } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { moves } from '@/app/movement'
import { usePlace } from '@/app/place'
import { useIsWide } from '@/app/useIsWide'
import { ErrorState } from '@/components/ErrorState'
import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { describeCurrency } from '@/money/describeCurrency'
import { RequireCurrencies } from '@/money/RequireCurrencies'
import { GroupSwitcher } from '@/sidebars/GroupSwitcher'
import { TourLine } from '@/tour/TourLine'
import { GroupDescription } from './GroupDescription'
import { GroupTabs } from './GroupTabs'
import { useGroup } from './useGroup'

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
      <ViewTransition default="none" update={moves({ tab: 'tab' })}>
        <div>
          <RequireCurrencies isInside />
        </div>
      </ViewTransition>
    </div>
  )
}

function GroupTitle({ id }: { id: string }) {
  const {
    group: { data: group },
    canChange,
  } = useGroup(id)
  const { title } = usePlace()
  const isWide = useIsWide()
  usePageTitle(`${title}, ${group?.name ?? 'Group'}`)

  if (!group) {
    // As tall as the name and members, so the page doesn't jump.
    return (
      <div
        role="status"
        className="h-27 px-5 py-4 md:h-35.5 md:px-10 md:py-6.5"
      >
        <span className="sr-only">Loading the group…</span>
        <div className="h-10 w-60 max-w-full animate-waiting bg-settled md:h-13" />
      </div>
    )
  }
  const members = group.activeMembers.length
  const { name, symbol } = describeCurrency(group.currency)
  return (
    <>
      <PageTitle
        actions={
          canChange && (
            <Button
              asChild
              // On a phone it stays within reach of the thumb, on the tabs
              // where it's the likely next thing.
              className={`max-md:fixed max-md:right-5 max-md:bottom-5 max-md:z-5 max-md:[view-transition-name:add] max-md:ring-4 max-md:ring-background ${title === 'Expenses' || title === 'Balances' ? '' : 'max-md:hidden'}`}
            >
              <Link to={`/groups/${id}/expenses/new`}>Add expense</Link>
            </Button>
          )
        }
        detail={
          <>
            <p>
              <span className="max-md:hidden">{name}, </span>
              {group.currency}
              {symbol && ` (${symbol})`}. {members}{' '}
              {members === 1 ? 'member' : 'members'}
              {group.status === 'ARCHIVED' && '. Archived, read only'}
            </p>
            {group.description && (
              <GroupDescription key={id}>{group.description}</GroupDescription>
            )}
          </>
        }
      >
        {isWide ? group.name : <GroupSwitcher id={id} name={group.name} />}
      </PageTitle>
      <TourLine key={id} groupId={id} />
    </>
  )
}
