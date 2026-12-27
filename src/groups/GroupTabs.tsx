import { Link, useLocation } from 'react-router'

import { tabs } from './tabs'

/** Under the group's name. Pages inside a tab have the trail instead. */
export function GroupTabs({ id, name }: { id: string; name: string }) {
  const here = useLocation().pathname.replace(/\/$/, '')
  const home = `/groups/${id}`
  return (
    <nav
      aria-label={name}
      className="flex flex-wrap justify-between gap-x-3 border-b px-5 md:justify-start md:gap-8.5 md:px-10"
    >
      {tabs.map(({ path, label }) => (
        <Link
          key={path}
          to={home + path}
          // Tabs are one page to go back from, not a step each.
          replace
          preventScrollReset
          aria-current={here === home + path ? 'page' : undefined}
          className="-mb-px inline-flex min-h-14 items-center border-b-4 border-transparent pt-1 text-[0.9375rem] text-muted-foreground hover:text-foreground aria-[current]:border-foreground aria-[current]:font-bold aria-[current]:text-foreground md:text-[1.0625rem]"
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}
