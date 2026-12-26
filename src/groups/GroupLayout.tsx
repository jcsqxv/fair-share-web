import { ArchiveIcon, PlusIcon } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router'

import { ApiError } from '@/api/errors'
import { usePageTitle } from '@/app/usePageTitle'
import { ErrorState } from '@/components/ErrorState'
import { Button } from '@/components/ui/button'
import { useGroup } from './useGroup'

const tabs = [
  { path: '', label: 'Expenses' },
  { path: '/balances', label: 'Balances' },
  { path: '/settlements', label: 'Settlements' },
  { path: '/recurring-expenses', label: 'Recurring' },
  { path: '/members', label: 'Members' },
  { path: '/activity', label: 'Activity', adminOnly: true },
  { path: '/settings', label: 'Settings', adminOnly: true },
]

const currencyNames = new Intl.DisplayNames('en', { type: 'currency' })

/** The name and tabs around a group's main pages. */
export function GroupLayout() {
  const { id = '' } = useParams()
  const { group, isAdmin, canChange } = useGroup(id)
  const home = `/groups/${id}`

  const { pathname } = useLocation()
  const open = tabs.find((tab) => home + tab.path === pathname)?.label
  usePageTitle([open, group.data?.name ?? 'Group'].filter(Boolean).join(', '))

  // A failed reload keeps the group on screen, unless the person was removed.
  const removed =
    group.error instanceof ApiError && group.error.code === 'ACCESS_DENIED'
  if (group.error && (group.isLoadingError || removed)) {
    return (
      <ErrorState
        error={group.error}
        what="this group"
        onRetry={() => void group.refetch()}
      />
    )
  }

  const members = group.data?.activeMembers.length
  return (
    <>
      <div className="flex flex-col gap-4.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-[1_1_18rem]">
            {group.data ? (
              <>
                <h1 className="text-[1.75rem] leading-tight wrap-anywhere sm:text-[2.125rem]">
                  {group.data.name}
                </h1>
                <p className="mt-1.5 text-muted-foreground">
                  {members} {members === 1 ? 'member' : 'members'}, in{' '}
                  {currencyNames.of(group.data.currency)} ({group.data.currency}
                  )
                </p>
              </>
            ) : (
              // As tall as the name and members, so the page doesn't jump.
              <div role="status" className="h-16">
                <span className="sr-only">Loading the group…</span>
                <div className="h-8 w-48 animate-pulse rounded-md bg-border motion-reduce:animate-none" />
              </div>
            )}
          </div>
          {canChange && (
            <Button asChild>
              <Link to={`${home}/expenses/new`}>
                <PlusIcon aria-hidden="true" />
                Add expense
              </Link>
            </Button>
          )}
        </div>
        <nav
          aria-label={group.data?.name ?? 'Group'}
          className="flex gap-1 overflow-x-auto border-b"
        >
          {tabs
            .filter((tab) => isAdmin || !tab.adminOnly)
            .map((tab) => (
              <NavLink
                key={tab.path}
                to={home + tab.path}
                end
                className="inline-flex min-h-11.5 flex-none items-center rounded-t-lg border-b-3 border-transparent px-3.5 font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset aria-[current=page]:border-foreground aria-[current=page]:text-foreground"
              >
                {tab.label}
              </NavLink>
            ))}
        </nav>
      </div>
      {group.data?.status === 'ARCHIVED' && (
        <p className="flex items-center gap-3 rounded-xl bg-muted px-4 py-3.5">
          <ArchiveIcon aria-hidden="true" className="size-5 shrink-0" />
          This group is archived, so it’s read only.
        </p>
      )}
      <Outlet />
    </>
  )
}
