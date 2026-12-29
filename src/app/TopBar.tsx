import type { ReactNode } from 'react'
import { ArrowLeftIcon, BellIcon, XIcon } from 'lucide-react'
import { Link } from 'react-router'

import { shapeOf } from '@/account/shapes'
import { useAccount } from '@/account/useAccount'
import { Logo } from '@/components/Logo'
import { Avatar } from '@/components/ui/avatar'
import { firstName } from '@/expenses/draft'
import { useExpense } from '@/expenses/useExpense'
import { tabLabel } from '@/groups/tabs'
import { useGroup } from '@/groups/useGroup'
import { useUnreadCount } from '@/notifications/useNotifications'
import { useRecurring } from '@/recurring/useRecurring'
import { PayTitle } from '@/settlements/PayTitle'
import { usePaymentName } from '@/settlements/usePayment'
import { GroupsButton, SideButton } from '@/sidebars/SidebarButtons'
import { usePlace } from './place'
import { useHasScrolled } from './useHasScrolled'
import { useLeave } from './useLeave'
import { useVisited, useVisitName } from './visited'

type Crumb = { label: string; to: string }
type Place = ReturnType<typeof usePlace>
type BarProps = { place: Place; group?: Crumb }

const home: Crumb = { label: 'Home', to: '/' }

/** Says where the person is, and leads back or out of a form. */
export function TopBar() {
  const place = usePlace()
  if (place.isTour) return <TourBar isLast={place.tourStep === '4'} />
  if (place.groupId) return <GroupTopBar place={place} id={place.groupId} />
  return place.task ? <FormBar place={place} /> : <MainBar place={place} />
}

function GroupTopBar({ place, id }: { id: string; place: Place }) {
  const { group, isUnavailable } = useGroup(id)
  const name = (!isUnavailable && group.data?.name) || 'A group'
  const expense = useExpense(id, place.expenseId).data?.title
  const recurring = useRecurring(id, place.recurringId).data?.title
  const payment = usePaymentName(id, place.paymentId)
  const title = expense ?? recurring ?? payment
  if (place.task) {
    return <FormBar place={place} group={name} expense={expense ?? recurring} />
  }
  return (
    <MainBar
      place={title ? { ...place, title } : place}
      group={{ label: name, to: `/groups/${id}` }}
    />
  )
}

/** On a phone, the way back takes the logo's place and the trail is left out. */
function MainBar({ place, group }: BarProps) {
  const { before } = useVisited()
  const above = group && !place.isTab ? [home, group] : [home]
  if (place.isInTab && place.up) {
    above.push({ label: upLabel(place.up, group), to: place.up })
  } else if (
    // Such as Balances, for a payment opened there.
    before?.isTab &&
    before.groupId === place.groupId &&
    before.path !== group?.to &&
    !place.isTab
  ) {
    above.push(before)
  }
  const here = place.isTab && group ? group.label : place.title
  const isGroupHome = place.isTab && place.title === 'Expenses'
  useVisitName(isGroupHome ? here : place.title)

  // Left before its name arrived, a group would still be without one.
  const last = before?.path === group?.to ? group : before
  const back =
    place.up &&
    (last && before
      ? { to: before.to, label: last.label }
      : {
          to: place.up,
          label: place.partOf?.title ?? upLabel(place.up, group),
        })
  return (
    <header className="sticky top-0 z-10 bg-background [view-transition-name:bar]">
      <div className="flex h-16 items-center gap-1.5 app-bar border-b md:gap-3">
        <GroupsButton />
        <Link
          to="/"
          className={`mr-auto inline-flex min-h-11 shrink-0 items-center ${back ? 'max-md:hidden' : ''}`}
        >
          <Logo />
          <span className="sr-only">, home</span>
        </Link>
        {back && (
          <BackLink
            back={back}
            className="-ml-1 mr-auto inline-flex min-h-12 min-w-0 items-center gap-2.5 text-[min(var(--text-md),6vw)] hover:underline md:hidden"
          >
            <span className="truncate">{back.label}</span>
          </BackLink>
        )}
        <Account />
        <SideButton />
      </div>
      {back && (
        <Trail above={above} here={here}>
          <BackLink
            back={back}
            className="inline-flex size-11 shrink-0 items-center justify-center bg-muted hover:bg-settled"
          />
        </Trail>
      )}
    </header>
  )
}

type BackLinkProps = {
  back: Crumb
  className: string
  children?: ReactNode
}

function BackLink({ back, className, children }: BackLinkProps) {
  const leave = useLeave()
  return (
    <Link
      to={back.to}
      // Going up takes this page's place, or "Back" there would return here.
      replace
      onClick={leave}
      aria-label={`Back to ${back.label}`}
      data-tip={children ? undefined : `Back to ${back.label}`}
      className={className}
    >
      <ArrowLeftIcon
        aria-hidden="true"
        strokeWidth={2.5}
        className="size-5.5 shrink-0"
      />
      {children}
    </Link>
  )
}

function Account() {
  const account = useAccount()
  const unread = useUnreadCount()
  const name = account.data?.displayName
  const label = name ? `${name}, your account` : 'Your account'
  // Both wait for the name, which moves the bell by its width, and show
  // together. Unseen rather than gone, and seen when the keyboard is on them.
  const unseen = account.isFetched ? '' : 'opacity-0 focus-visible:opacity-100'
  return (
    <>
      <Link
        to="/notifications"
        data-tip={`Notifications${unread > 0 ? `, ${unread} new` : ''}`}
        className={`relative inline-flex size-11 shrink-0 items-center justify-center hover:bg-muted ${unseen}`}
      >
        <BellIcon aria-hidden="true" />
        <span className="sr-only">
          Notifications{unread > 0 && `, ${unread} new`}
        </span>
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-0.5 right-0.5 h-[min(1.25rem,24px)] min-w-[min(1.25rem,24px)] bg-waiting-icon px-1 text-center text-[min(0.8125rem,15px)] leading-[min(1.25rem,24px)] font-medium text-on-icon"
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </Link>
      <Link
        to="/account"
        aria-label={label}
        data-tip={label}
        className={`group inline-flex min-h-11 shrink-0 items-center gap-3 md:ml-2 ${unseen}`}
      >
        {name && (
          <span className="max-w-40 truncate text-md font-medium group-hover:underline max-md:hidden">
            {firstName(name)}
          </span>
        )}
        {/* Their usual shape, even in a group where it differs. */}
        <Avatar shape={account.data && shapeOf(account.data.id)} tone="you" />
      </Link>
    </>
  )
}

/** Nothing but the way out, as the tour is a page to itself. */
function TourBar({ isLast }: { isLast: boolean }) {
  const leave = useLeave()
  return (
    <header className="sticky top-0 z-10 [view-transition-name:bar] flex h-16 items-center justify-between gap-4 page-bar border-b bg-background">
      <Link to="/" className="inline-flex min-h-11 shrink-0 items-center">
        <Logo />
        <span className="sr-only">, home</span>
      </Link>
      <Link
        to="/"
        replace
        onClick={leave}
        className="inline-flex min-h-12 shrink-0 items-center px-1 text-[min(var(--text-md),6vw)] font-medium underline underline-offset-4 hover:no-underline"
      >
        {isLast ? 'Close' : 'Skip'}
      </Link>
    </header>
  )
}

type TrailProps = { above: Crumb[]; here: string; children: ReactNode }

/** Stays under the bar, with a line only once something scrolls below it. */
function Trail({ above, here, children }: TrailProps) {
  const hasScrolled = useHasScrolled()
  return (
    <nav
      aria-label="You are here"
      className={`flex h-15 items-center gap-3 page-between page-bar border-b text-md whitespace-nowrap max-md:hidden ${hasScrolled ? '' : 'border-transparent'}`}
    >
      {children}
      {above.map(({ label, to }) => (
        <span
          key={to}
          className="flex min-w-8 items-center gap-3 first-of-type:shrink-0"
        >
          <Link
            to={to}
            data-tip-cut
            className="truncate py-2.5 -outline-offset-3 hover:underline"
          >
            {label}
          </Link>
          <span aria-hidden="true" className="text-muted-foreground">
            /
          </span>
        </span>
      ))}
      <span
        aria-current="page"
        data-tip-cut
        className="min-w-8 truncate font-bold"
      >
        {here}
      </span>
    </nav>
  )
}

type FormBarProps = { place: Place; group?: string; expense?: string }

/** Nothing but the way out, so that a form isn't left by accident. */
function FormBar({ place, group = '', expense = 'expense' }: FormBarProps) {
  const leave = useLeave()
  return (
    <header className="sticky top-0 z-10 [view-transition-name:bar] flex h-16 items-center justify-between gap-4 app-bar border-b bg-background text-[min(var(--text-md),6vw)]">
      <GroupsButton />
      <span data-tip-cut className="mr-auto truncate font-bold">
        {place.isPayment ? (
          <PayTitle />
        ) : (
          (place.barTitle?.(group, expense) ?? place.title)
        )}
      </span>
      <Link
        to={place.up ?? '/'}
        replace
        className="inline-flex min-h-12 shrink-0 items-center gap-2 hover:underline"
        onClick={leave}
      >
        <XIcon aria-hidden="true" className="size-4.5" strokeWidth={2.5} />
        Cancel
      </Link>
      <SideButton />
    </header>
  )
}

function upLabel(up: string, group?: Crumb): string {
  if (up === home.to || !group) return home.label
  return up === group.to ? group.label : tabLabel(up, group.to)
}
