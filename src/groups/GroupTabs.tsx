import { ViewTransition } from 'react'
import { Link, useLocation } from 'react-router'

import { moves } from '@/app/movement'
import { useNeedsAnswer } from '@/balances/useNeedsAnswer'
import { tabs } from './tabs'
import { useToDo } from './useToDo'

/** Under the group's name. Pages inside a tab have the trail instead. */
export function GroupTabs({ id, name }: { id: string; name: string }) {
  const here = useLocation().pathname.replace(/\/$/, '')
  const home = `/groups/${id}`
  return (
    <nav
      aria-label={name}
      className="flex flex-wrap justify-between gap-x-2 page-band border-b md:justify-start md:gap-8.5"
    >
      {tabs.map(({ path, label }) => (
        <Link
          key={path}
          to={home + path}
          // Tabs are one page to go back from, not a step each.
          replace
          preventScrollReset
          aria-current={here === home + path ? 'page' : undefined}
          className="relative inline-flex min-h-14 items-center gap-1.25 md:gap-1.75 text-[0.9375rem] max-[22.5rem]:text-sm text-muted-foreground hover:text-foreground aria-[current]:font-bold aria-[current]:text-foreground md:text-md"
        >
          {label}
          {here === home + path && (
            <ViewTransition
              name="tab-line"
              default="none"
              share={moves({ tab: 'tab-line' })}
            >
              <span className="absolute inset-x-0 -bottom-px border-b-4 border-foreground" />
            </ViewTransition>
          )}
          {path === '/balances' && <PaymentCount groupId={id} />}
          {path === '/people' && <RequestCount groupId={id} />}
        </Link>
      ))}
    </nav>
  )
}

/** Payments to check, and the person's own that didn't arrive. */
function PaymentCount({ groupId }: { groupId: string }) {
  const count = useNeedsAnswer(groupId).length
  return (
    <Count
      count={count}
      meaning={count === 1 ? 'payment needs you' : 'payments need you'}
    />
  )
}

/** People to let in, for admins. */
function RequestCount({ groupId }: { groupId: string }) {
  const count = (useToDo().data ?? []).filter(
    (one) => one.type === 'JOIN_REQUEST' && one.groupId === groupId,
  ).length
  return (
    <Count
      count={count}
      meaning={count === 1 ? 'person wants to join' : 'people want to join'}
    />
  )
}

function Count({ count, meaning }: { count: number; meaning: string }) {
  if (count === 0) return null
  return (
    <>
      <span
        aria-hidden="true"
        data-tip={`${count} ${meaning}`}
        className="h-[1.25rem] min-w-[1.25rem] bg-waiting-icon px-1 text-center text-[0.8125rem] leading-[1.25rem] font-medium text-on-icon"
      >
        {count}
      </span>{' '}
      <span className="sr-only">
        {count} {meaning}
      </span>
    </>
  )
}
