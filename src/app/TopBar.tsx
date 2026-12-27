import type { ReactNode } from 'react'
import { ArrowLeftIcon, BellIcon, LogOutIcon, XIcon } from 'lucide-react'
import { useAuth } from 'react-oidc-context'
import { Link, useNavigate, useNavigationType } from 'react-router'

import { shapeOf } from '@/account/shapes'
import { useAccount } from '@/account/useAccount'
import { Logo } from '@/components/Logo'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { useExpense } from '@/expenses/useExpense'
import { GroupTabs } from '@/groups/GroupTabs'
import { tabLabel } from '@/groups/tabs'
import { useGroup } from '@/groups/useGroup'
import { usePlace } from './place'

type Crumb = { label: string; to: string }
type BarProps = { place: ReturnType<typeof usePlace>; group?: Crumb }

const home: Crumb = { label: 'Your groups', to: '/' }

/** Says where the person is, and leads one level up or out of a task. */
export function TopBar() {
  const place = usePlace()
  if (place.groupId) return <GroupTopBar place={place} id={place.groupId} />
  return place.task ? (
    <TaskBar place={place} />
  ) : (
    <header className="sticky top-0 z-10 border-b bg-background">
      <MainBar place={place} />
    </header>
  )
}

function GroupTopBar({ place: here, id }: { id: string } & BarProps) {
  const { group, isUnavailable } = useGroup(id)
  const name = (!isUnavailable && group.data?.name) || 'A group'
  const crumb = { label: name, to: `/groups/${id}` }
  const expense = useExpense(id, here.expenseId).data?.title
  if (here.task) {
    const above = expense && here.up ? { label: expense, to: here.up } : crumb
    return <TaskBar place={here} group={above} />
  }
  const place = expense ? { ...here, title: expense } : here
  return (
    <header className="sticky top-0 z-10 border-b bg-background">
      <MainBar place={place} group={crumb} />
      {!isUnavailable && <GroupTabs id={id} place={place} />}
    </header>
  )
}

function MainBar({ place, group }: BarProps) {
  const auth = useAuth()
  const account = useAccount()
  const name = account.data?.displayName ?? ''

  const above = place.up ? (group && !place.isTab ? [home, group] : [home]) : []
  const here = place.isTab && group ? group.label : place.title

  return (
    <div className="flex items-center gap-1.5 px-5 py-2 md:gap-5 md:px-10 md:py-2.5">
      <Link
        to="/"
        className={`inline-flex min-h-11 shrink-0 items-center ${place.up ? 'max-md:hidden' : ''}`}
      >
        <Logo />
        <span className="sr-only">, your groups</span>
      </Link>
      <Crumbs
        above={above}
        here={here}
        className={
          place.up
            ? 'max-md:-ml-2.5 md:border-l md:pl-5'
            : 'md:border-l md:pl-5'
        }
      >
        {place.up && (
          <Link
            to={place.up}
            aria-label={`Back to ${upLabel(place.up, group)}`}
            className="inline-flex size-11 shrink-0 items-center justify-center hover:bg-settled md:bg-muted"
          >
            <ArrowLeftIcon aria-hidden="true" strokeWidth={2.75} />
          </Link>
        )}
      </Crumbs>
      <Link
        to="/notifications"
        className="inline-flex size-11 shrink-0 items-center justify-center hover:bg-muted"
      >
        <BellIcon aria-hidden="true" />
        <span className="sr-only">Notifications</span>
      </Link>
      <Link to="/account" className="inline-flex shrink-0">
        {/* Their usual shape, even in a group where it differs. */}
        <Avatar shape={account.data && shapeOf(account.data.id)} tone="you" />
        <span className="sr-only">{name}</span>
        <span className="sr-only">Your account</span>
      </Link>
      <Button
        variant="outline"
        className="min-h-11 max-md:w-11 max-md:border-0 max-md:px-0"
        onClick={() => void auth.signoutRedirect()}
      >
        <LogOutIcon aria-hidden="true" className="md:hidden" />
        <span className="max-md:sr-only">Sign out</span>
      </Button>
    </div>
  )
}

function TaskBar({ place, group }: BarProps) {
  const navigate = useNavigate()
  // Only after a link inside the app is the page before this one ours. After
  // signing in it is Keycloak's, and an opened address may have none.
  const cameFromHere = useNavigationType() === 'PUSH'
  return (
    <header className="sticky top-0 z-10 flex items-center gap-2 block-selected py-2 pr-5 pl-2.5 md:gap-5 md:px-10 md:py-2.5">
      <Crumbs above={[group ?? home]} here={place.title} plain />
      <Link
        to={place.up ?? '/'}
        replace
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2.5 font-bold hover:underline max-md:order-first max-md:w-11"
        onClick={(event) => {
          if (!cameFromHere) return
          event.preventDefault()
          void navigate(-1)
        }}
      >
        <XIcon aria-hidden="true" className="size-5.5" strokeWidth={2.75} />
        <span className="max-md:sr-only">Cancel</span>
      </Link>
    </header>
  )
}

type CrumbsProps = {
  above: Crumb[]
  here: string
  /** Leaves the links out, so a task isn't left by accident. */
  plain?: boolean
  className?: string
  children?: ReactNode
}

/** On a phone, only the level above, on a line of its own. */
function Crumbs({ above, here, plain, className = '', children }: CrumbsProps) {
  return (
    <nav
      aria-label="You are here"
      className={`flex min-w-0 flex-1 items-center gap-1.5 md:gap-3 ${className}`}
    >
      {children}
      <div
        className={`flex min-w-0 flex-col text-[0.9375rem] leading-tight md:flex-row md:items-center md:gap-3 md:text-[1.0625rem] ${above.length === 0 ? 'max-md:sr-only' : ''}`}
      >
        {above.map(({ label, to }, index) => (
          <div
            key={to}
            className={`flex min-w-0 gap-3 font-medium md:items-center ${index < above.length - 1 ? 'shrink-0 max-md:hidden' : ''} ${plain ? '' : 'text-muted-foreground'}`}
          >
            {plain ? (
              <span className="truncate">{label}</span>
            ) : (
              <Link
                to={to}
                className="truncate -outline-offset-3 hover:underline md:py-2.5"
              >
                {label}
              </Link>
            )}
            <span aria-hidden="true" className="max-md:hidden">
              /
            </span>
          </div>
        ))}
        <span
          aria-current="page"
          className={`truncate font-extrabold max-md:text-[1.1875rem] max-md:tracking-tight ${above.length > 1 ? 'md:max-w-1/2 md:shrink-0' : ''}`}
        >
          {here}
        </span>
      </div>
    </nav>
  )
}

function upLabel(up: string, group?: Crumb): string {
  if (up === home.to || !group) return home.label
  return up === group.to ? group.label : tabLabel(up, group.to)
}
