import { BellIcon, ChevronRightIcon } from 'lucide-react'
import { Link } from 'react-router'

import { describeFailure } from '@/api/describeFailure'
import { BarMenu } from '@/app/BarMenu'
import { dayInList } from '@/app/dates'
import { useIsWide } from '@/app/useIsWide'
import { ErrorReference } from '@/components/ErrorReference'
import { Button } from '@/components/ui/button'
import { useGroups } from '@/groups/useGroups'
import { heard } from '@/money/heard'
import { hideIn, useHidden } from '@/money/hidden'
import { KindIcon } from './KindIcon'
import { targetOf } from './kinds'
import {
  useMarkRead,
  useNewestUnread,
  useUnreadCount,
  type Notification,
} from './useNotifications'

type BellProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Added to the button. */
  className: string
}

/** The number of unread notifications, and the newest of them. */
export function Bell({ className, ...menu }: BellProps) {
  const unread = useUnreadCount()
  const label = `Notifications${unread > 0 ? `, ${unread} new` : ''}`
  return (
    <BarMenu
      {...menu}
      label="Notifications"
      className="md:w-90"
      trigger={
        <button
          type="button"
          data-tip={menu.open ? undefined : label}
          className={`relative inline-flex size-11 shrink-0 cursor-pointer items-center justify-center hover:bg-muted aria-expanded:bg-muted ${className}`}
        >
          <BellIcon aria-hidden="true" />
          <span className="sr-only">{label}</span>
          {unread > 0 && (
            <span
              aria-hidden="true"
              className="absolute top-0.5 right-0.5 h-[min(1.25rem,24px)] min-w-[min(1.25rem,24px)] bg-waiting-icon px-1 text-center text-[min(0.8125rem,15px)] leading-[min(1.25rem,24px)] font-medium text-on-icon"
            >
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </button>
      }
    >
      <Newest onChoose={() => menu.onOpenChange(false)} />
    </BarMenu>
  )
}

/** Only there while the panel is open, so that it loads then. */
function Newest({ onChoose }: { onChoose: () => void }) {
  const newest = useNewestUnread()
  return (
    <>
      <h2 className="border-b px-5 py-3.5 text-lg leading-tight font-bold md:px-4">
        Unread
      </h2>
      {newest.isPending ? (
        <p role="status" className="px-5 py-3.5 text-muted-foreground md:px-4">
          Loading…
        </p>
      ) : newest.isError ? (
        <div
          role="alert"
          className="grid justify-items-start gap-3 px-5 py-3.5 md:px-4"
        >
          <p>
            {describeFailure(newest.error)}
            <ErrorReference error={newest.error} />
          </p>
          <Button variant="outline" onClick={() => void newest.refetch()}>
            Try again
          </Button>
        </div>
      ) : newest.data.length === 0 ? (
        <p className="px-5 py-3.5 text-muted-foreground md:px-4">
          Nothing new since you last looked.
        </p>
      ) : (
        <ul>
          {newest.data.map((one) => (
            <Row key={one.id} notification={one} onChoose={onChoose} />
          ))}
        </ul>
      )}
      <Link
        to="/notifications"
        onClick={onChoose}
        className="flex min-h-14 items-center justify-between gap-3 border-t px-5 py-2 font-bold -outline-offset-3 hover:bg-muted md:px-4"
      >
        Show all notifications
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0" />
      </Link>
    </>
  )
}

type RowProps = { notification: Notification; onChoose: () => void }

/** Leads where a press in the list of notifications leads. */
function Row({ notification, onChoose }: RowProps) {
  const { id, title, groupId, createdAt } = notification
  const isWide = useIsWide()
  const markRead = useMarkRead()
  useHidden()
  const group = useGroups().data?.find((one) => one.id === groupId)
  const chosen = `/notifications/${id}`
  return (
    <li className="not-first:border-t">
      <Link
        to={isWide ? chosen : (targetOf(notification)?.to ?? chosen)}
        onClick={() => {
          // Beside the list, showing it marks it.
          if (!isWide) markRead.mutate(id)
          onChoose()
        }}
        className="flex min-h-16 pressable items-center gap-3.5 px-5 py-2.5 -outline-offset-3 md:px-4"
      >
        <KindIcon notification={notification} />
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span className="block leading-snug font-medium">
            {heard(hideIn(title))}
          </span>{' '}
          <span className="block text-[0.9375rem] leading-snug text-muted-foreground">
            {group ? `${group.name}, ` : ''}
            {dayInList(createdAt, !group)}
          </span>
        </span>
      </Link>
    </li>
  )
}
