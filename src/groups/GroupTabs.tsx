import { useEffect, useRef } from 'react'
import { Link } from 'react-router'

import type { usePlace } from '@/app/place'
import { Button } from '@/components/ui/button'
import { tabs } from './tabs'
import { useGroup } from './useGroup'

// On a phone the row is wider than the screen.
const bringIntoView = (tab: Element | null | undefined) =>
  tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' })

type GroupTabsProps = { id: string; place: ReturnType<typeof usePlace> }

/** A phone has room for them only on the tabs themselves, not on pages inside. */
export function GroupTabs({ id, place }: GroupTabsProps) {
  const { group, isAdmin, canChange } = useGroup(id)
  const home = `/groups/${id}`

  const row = useRef<HTMLElement>(null)
  useEffect(() => {
    bringIntoView(row.current?.querySelector('[aria-current]'))
  }, [place.tab, isAdmin])

  return (
    <div
      className={`flex items-center gap-5 px-5 md:border-t md:px-10 ${place.isTab ? '' : 'max-md:hidden'}`}
    >
      <nav
        ref={row}
        aria-label={group.data?.name ?? 'Group'}
        className="flex min-w-0 flex-1 gap-5 overflow-x-auto md:gap-8.5"
      >
        {tabs
          .filter((tab) => isAdmin || !tab.adminOnly)
          .map(({ path, label }) => {
            const open = place.tab === home + path
            return (
              <Link
                key={path}
                to={home + path}
                aria-current={
                  open ? (place.isTab ? 'page' : 'true') : undefined
                }
                onFocus={(event) => bringIntoView(event.currentTarget)}
                // The outline goes inside, as the row cuts off what is outside.
                className="inline-flex min-h-14 flex-none items-center pb-1 font-medium text-muted-foreground outline-current -outline-offset-5 hover:text-foreground aria-[current]:border-b-4 aria-[current]:border-foreground aria-[current]:pb-0 aria-[current]:font-bold aria-[current]:text-foreground"
              >
                {label}
              </Link>
            )
          })}
      </nav>
      {canChange && (
        <div className="flex shrink-0 items-center justify-between gap-3.5 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:border-t-4 max-md:border-foreground max-md:bg-background max-md:px-5 max-md:py-3">
          <span className="font-bold md:hidden">Paid for something?</span>
          <Button asChild className="md:min-h-11">
            <Link to={`${home}/expenses/new`}>Add expense</Link>
          </Button>
        </div>
      )}
    </div>
  )
}
