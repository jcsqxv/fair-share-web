import { useEffect, useRef, useState, ViewTransition } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'

import { describeFailure } from '@/api/describeFailure'
import { ApiError } from '@/api/errors'
import { dayInList } from '@/app/dates'
import { useTell } from '@/app/messages'
import { moves } from '@/app/movement'
import { useIsWide } from '@/app/useIsWide'
import { usePageTitle } from '@/app/usePageTitle'
import { EmptyState } from '@/components/EmptyState'
import { ErrorReference } from '@/components/ErrorReference'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { Section } from '@/components/Section'
import { ShowMore } from '@/components/ShowMore'
import { Slides } from '@/components/Slides'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useGroups } from '@/groups/useGroups'
import { ListTools } from '@/lists/ListTools'
import { useChoices } from '@/lists/useChoices'
import { useKept } from '@/lists/useKept'
import { describeFound } from '@/lists/words'
import { heard } from '@/money/heard'
import { hideIn, useHidden } from '@/money/hidden'
import { KindIcon } from './KindIcon'
import { targetOf } from './kinds'
import { NotificationPane } from './NotificationPane'
import {
  useMarkAllRead,
  useMarkRead,
  useNotifications,
  useOpened,
  useUnreadCount,
  type Notification,
} from './useNotifications'

/**
 * The list beside what the chosen one is about. On a phone there is only the
 * list, which leads straight to the page each is about.
 */
export function NotificationsPage() {
  const { notificationId: id = '' } = useParams()
  const isWide = useIsWide()
  const groups = useGroups()
  const [address, setAddress] = useSearchParams()
  const showsRead = address.get('show') === 'read'
  const { query, values, tools } = useChoices([
    {
      name: 'group',
      label: 'Group',
      options: [
        { value: '', label: 'Any group' },
        ...(groups.data ?? []).map((one) => ({
          value: one.id,
          label: one.name,
        })),
      ],
      isLoading: groups.isPending,
    },
  ])
  const groupId = values.group ?? ''
  // A search looks everywhere.
  const isUnread = !showsRead && query === ''
  const list = useNotifications({ query, isUnread, groupId })
  const data = useKept(list.data)
  const isOn = query !== '' || tools.count > 0
  const loaded = data?.rows ?? []

  const listed = loaded.find((one) => one.id === id)
  const opened = useOpened(id, Boolean(id) && !list.isPending && !listed?.read)
  /** The one that was used without choosing it, which stays as well. */
  const [used, setUsed] = useState<Notification>()
  const reading = id
    ? (listed ?? opened.data)
    : used && (loaded.find((one) => one.id === used.id) ?? used)
  const all = isUnread ? withoutRead(loaded, reading, groupId) : loaded
  // Without a choice the newest shows, but it only counts as read once used.
  const chosen = reading ?? (isWide && !id ? all[0] : undefined)
  // The API doesn't know that some were read since the list was loaded.
  const gone = loaded.length - all.length
  const total = (list.data?.total ?? 0) - gone

  const isEmpty =
    all.length === 0 && total <= 0 && !!list.data && !list.isPlaceholderData
  const hasReadAll = isEmpty && isUnread && !isOn
  const everything = useNotifications(
    { query: '', isUnread: false, groupId: '' },
    hasReadAll,
  )
  const hasNone =
    isEmpty && !isOn && (showsRead || everything.data?.total === 0)

  const unread = useUnreadCount()
  const tell = useTell()
  const markRead = useMarkRead()
  const markAll = useMarkAllRead(() => {
    if (!id && chosen) setUsed({ ...chosen, read: true })
    // The button goes away.
    tell('All marked as read', { takesFocus: true })
  })
  const markUsed = () => {
    // One press gives several of these events, also from a dialog.
    if (id || !chosen || chosen.read || used?.id === chosen.id) return
    setUsed({ ...chosen, read: true })
    markRead.mutate(chosen.id)
  }

  const toggle = useRef<HTMLButtonElement>(null)
  const wantsToggle = useRef(false)
  useEffect(() => {
    // The one that was pressed can give way to the other, with the focus.
    if (!wantsToggle.current || !toggle.current || list.isPlaceholderData)
      return
    wantsToggle.current = false
    if (document.activeElement === document.body) toggle.current.focus()
  })
  const showOrHide = (
    <Button
      ref={toggle}
      variant="outline"
      onClick={() => {
        wantsToggle.current = true
        setAddress(
          (now) => {
            const next = new URLSearchParams(now)
            if (showsRead) next.delete('show')
            else next.set('show', 'read')
            return next
          },
          { replace: true, preventScrollReset: true },
        )
      }}
    >
      {showsRead ? 'Hide read' : 'Show read'}
    </Button>
  )
  usePageTitle('Notifications')

  const hasUnread = unread > 0 || all.some(({ read }) => !read)
  return (
    <>
      <div className={id && 'max-md:sr-only'}>
        <PageTitle
          actions={
            hasUnread && (
              <Button
                variant="outline"
                className={id && 'max-md:hidden'}
                disabled={markAll.isPending}
                onClick={() => markAll.mutate()}
              >
                {markAll.isPending ? 'Marking…' : 'Mark all as read'}
              </Button>
            )
          }
        >
          Notifications
        </PageTitle>
      </div>
      {markAll.error && (
        <div className="px-5 md:px-10">
          <Notice role="alert" tone="problem" className="mb-4 md:px-5">
            {describeFailure(markAll.error)}
            <ErrorReference error={markAll.error} />
          </Notice>
        </div>
      )}
      {list.error && !data ? (
        <ErrorState
          isInside
          error={list.error}
          what="your notifications"
          onRetry={() => void list.refetch()}
        />
      ) : !data ? (
        <Loading label="Loading your notifications…" />
      ) : hasNone ? (
        <Section title="Nothing yet" className="px-5 pb-12 md:px-10 md:pt-3">
          <p className="text-md">
            When someone adds an expense, pays you or asks to join, it shows up
            here.
          </p>
        </Section>
      ) : (
        <div className="grid items-start gap-x-[clamp(1.75rem,5*var(--page-part),4rem)] px-5 pb-12 md:grid-cols-[minmax(280px,5fr)_minmax(0,7fr)] md:px-10 md:pt-3">
          <nav
            aria-label="Notifications"
            className={`[scrollbar-width:thin] md:sticky md:top-34 md:max-h-[calc(100svh-9.25rem)] md:overflow-y-auto ${id ? 'max-md:hidden' : ''}`}
          >
            <ListTools
              label="Search notifications"
              {...tools}
              found={
                list.isPlaceholderData
                  ? 'Searching…'
                  : list.data &&
                    describeFound(
                      total,
                      isUnread
                        ? ['unread notification', 'unread notifications']
                        : ['notification', 'notifications'],
                      query,
                    ) + (query && '. Read ones are included')
              }
            />
            {/* While searching, there is nothing for it to change. */}
            {query === '' && !hasReadAll && (
              <div className="mb-3">{showOrHide}</div>
            )}
            {list.isError && !list.data && (
              <Notice
                role="alert"
                tone="problem"
                className="mb-4 md:px-5"
                action={
                  <Button variant="outline" onClick={() => void list.refetch()}>
                    Try again
                  </Button>
                }
              >
                That didn’t work, so these are the ones from before.
              </Notice>
            )}
            {hasReadAll &&
              (everything.isPending ? (
                <Loading label="Loading your notifications…" />
              ) : (
                <EmptyState title="You’ve read everything" action={showOrHide}>
                  Anything new shows up here.
                </EmptyState>
              ))}
            <ul
              aria-busy={list.isPlaceholderData}
              className={`border-b empty:hidden ${list.isPlaceholderData ? 'opacity-60' : ''}`}
            >
              {all.map((one) => (
                <Slides key={one.id}>
                  <NotificationRow
                    notification={one}
                    isWide={isWide}
                    isChosen={isWide && one.id === chosen?.id}
                    onOpen={() => {
                      setUsed(undefined)
                      if (!isWide && !one.read) markRead.mutate(one.id)
                    }}
                  />
                </Slides>
              ))}
            </ul>
            {list.isFetchNextPageError && (
              <Notice role="alert" tone="problem" className="mt-4 md:px-5">
                {describeFailure(list.error)}
                <ErrorReference error={list.error} />
              </Notice>
            )}
            {list.data && !list.isPlaceholderData && all.length > 0 && (
              <ShowMore
                shown={all.length}
                total={total}
                first={20}
                isLoading={list.isFetchingNextPage}
                onMore={async () => {
                  // What was read is gone there, which moves the rest up.
                  if (gone > 0) await list.refetch()
                  await list.fetchNextPage()
                }}
                onLess={list.showLess}
              />
            )}
          </nav>
          <ViewTransition default="none" update={moves({ tab: 'tab' })}>
            <div
              className={`min-w-0 ${id ? 'max-md:pt-7.5' : 'max-md:hidden'}`}
              // Not every browser gives a pressed button the focus.
              onFocus={markUsed}
              onClick={markUsed}
            >
              {chosen ? (
                <NotificationPane key={chosen.id} notification={chosen} />
              ) : opened.error ? (
                <NotFound
                  error={opened.error}
                  onRetry={() => void opened.refetch()}
                />
              ) : (
                id && <Loading label="Loading the notification…" />
              )}
            </div>
          </ViewTransition>
        </div>
      )}
    </>
  )
}

/**
 * The unread ones, and the one that is being read, so that it doesn't go away
 * under the mouse. It can be missing when the list was loaded again.
 */
function withoutRead(
  loaded: readonly Notification[],
  reading: Notification | undefined,
  groupId: string,
): Notification[] {
  const rows = loaded.filter((one) => !one.read || one.id === reading?.id)
  if (
    !reading ||
    rows.some((one) => one.id === reading.id) ||
    (groupId && reading.groupId !== groupId)
  )
    return rows
  return [...rows, reading].toSorted((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )
}

function NotFound({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return error instanceof ApiError && error.status === 404 ? (
    <p className="text-md">This notification is no longer there.</p>
  ) : (
    <Notice
      role="alert"
      tone="problem"
      className="md:px-5"
      action={
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      }
    >
      {describeFailure(error)}
      <ErrorReference error={error} />
    </Notice>
  )
}

type NotificationRowProps = {
  notification: Notification
  isWide: boolean
  isChosen: boolean
  onOpen: () => void
}

function NotificationRow({
  notification,
  isWide,
  isChosen,
  onOpen,
}: NotificationRowProps) {
  const { id, title, groupId, read, createdAt } = notification
  const group = useGroups().data?.find((one) => one.id === groupId)
  useHidden()
  // The list beside it stays filtered.
  const here = {
    pathname: `/notifications/${id}`,
    search: useLocation().search,
  }
  return (
    <li className="border-t">
      <Link
        to={isWide ? here : (targetOf(notification)?.to ?? here)}
        // Beside the list they are one page to go back from.
        replace={isWide}
        preventScrollReset={isWide}
        onClick={onOpen}
        aria-current={isChosen ? 'true' : undefined}
        className="flex min-h-19 pressable items-center gap-4 py-2.5 -outline-offset-3 md:px-4 md:aria-[current]:bg-muted md:aria-[current]:shadow-[inset_4px_0_0_var(--ink)]"
      >
        <KindIcon notification={notification} />
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span
            className={`block text-lg leading-[1.3] ${read ? '' : 'font-bold'}`}
          >
            {heard(hideIn(title))}
          </span>{' '}
          <span className="block text-muted-foreground">
            {group ? `${group.name}, ` : ''}
            {dayInList(createdAt, !group)}
          </span>
        </span>{' '}
        {!read && (
          <span
            data-tip="Unread"
            className="size-3 shrink-0 rounded-full bg-you-icon"
          >
            <span className="sr-only">Unread</span>
          </span>
        )}
      </Link>
    </li>
  )
}
