import { useRef, ViewTransition } from 'react'
import { Link, useLocation, useParams } from 'react-router'

import { describeFailure } from '@/api/describeFailure'
import { ApiError } from '@/api/errors'
import { dayInList } from '@/app/dates'
import { useTell } from '@/app/messages'
import { moves } from '@/app/movement'
import { useIsWide } from '@/app/useIsWide'
import { usePageTitle } from '@/app/usePageTitle'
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

const showFilter = {
  name: 'show',
  label: 'Show',
  options: [
    { value: '', label: 'All' },
    { value: 'unread', label: 'Unread' },
  ],
}

/**
 * The list beside what the chosen one is about. On a phone there is only the
 * list, which leads straight to the page each is about.
 */
export function NotificationsPage() {
  const { notificationId: id = '' } = useParams()
  const isWide = useIsWide()
  const groups = useGroups()
  const { query, values, tools } = useChoices([
    showFilter,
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
  const list = useNotifications({
    query,
    isUnread: values.show === 'unread',
    groupId: values.group ?? '',
  })
  const data = useKept(list.data)
  const isOn = query !== '' || tools.count > 0
  const all = data?.rows ?? []
  const listed = all.find((one) => one.id === id)
  const opened = useOpened(id, Boolean(id) && !list.isPending && !listed?.read)
  // Without a choice the newest shows, but it only counts as read once used.
  const chosen = id ? (listed ?? opened.data) : isWide ? all[0] : undefined

  const unread = useUnreadCount()
  const tell = useTell()
  const markRead = useMarkRead()
  const markAll = useMarkAllRead(() =>
    // The button goes away.
    tell('All marked as read', { takesFocus: true }),
  )
  const used = useRef('')
  const markUsed = () => {
    // One press gives several of these events, also from a dialog.
    if (id || !chosen || chosen.read || used.current === chosen.id) return
    used.current = chosen.id
    markRead.mutate(chosen.id)
  }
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
          error={list.error}
          what="your notifications"
          onRetry={() => void list.refetch()}
        />
      ) : !data ? (
        <Loading label="Loading your notifications…" />
      ) : all.length === 0 && !isOn && !list.isPlaceholderData ? (
        <Section title="Nothing yet" className="px-5 pb-12 md:px-10 md:pt-3">
          <p className="text-[1.0625rem]">
            When someone adds an expense, pays you or asks to join, it shows up
            here.
          </p>
        </Section>
      ) : (
        <div className="grid items-start gap-x-[clamp(1.75rem,5vw,4rem)] px-5 pb-12 md:grid-cols-[minmax(17.5rem,5fr)_minmax(0,7fr)] md:px-10 md:pt-3">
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
                      list.data.total,
                      ['notification', 'notifications'],
                      query,
                    )
              }
            />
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
            {list.data && !list.isPlaceholderData && (
              <ShowMore
                shown={all.length}
                total={list.data.total}
                first={20}
                isLoading={list.isFetchingNextPage}
                onMore={() => void list.fetchNextPage()}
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

function NotFound({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return error instanceof ApiError && error.status === 404 ? (
    <p className="text-[1.0625rem]">This notification is no longer there.</p>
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
            {title}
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
