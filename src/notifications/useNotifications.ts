import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type Query,
  type QueryClient,
} from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'
import { keepFirstPage } from '@/lists/keepFirstPage'

type Schemas = components['schemas']
export type Notification = Schemas['NotificationDTO']
type Pages = InfiniteData<{ content: Notification[] }>

const countKey = ['notifications', 'unread-count']
const listKey = ['notifications', 'list']

/** There are no live updates, so the app asks this often. */
const EVERY = 45_000

/** How long the API still wants to be left alone, in milliseconds. */
function waitOf({ state }: Query<Schemas['UnreadCountDTO']>): number {
  const { error, errorUpdatedAt } = state
  const seconds = (error instanceof ApiError && error.retryAfter) || 0
  return Math.max(0, errorUpdatedAt + seconds * 1000 - Date.now())
}

/** Asked for again and again, but not while the tab is hidden. */
export function useUnreadCount(): number {
  const queryClient = useQueryClient()
  const mayAsk = (query: Query<Schemas['UnreadCountDTO']>) =>
    waitOf(query) === 0
  const { data } = useQuery({
    queryKey: countKey,
    queryFn: async () => {
      const before =
        queryClient.getQueryData<Schemas['UnreadCountDTO']>(countKey)
      const now = await unwrap(api.GET('/api/v1/notifications/unread-count'))
      if (before && now.count > before.count) {
        void queryClient.invalidateQueries({ queryKey: listKey })
      }
      return now
    },
    refetchInterval: (query) => Math.max(EVERY, waitOf(query)),
    refetchOnMount: mayAsk,
    refetchOnWindowFocus: mayAsk,
    refetchOnReconnect: mayAsk,
    retryOnMount: false,
  })
  return data?.count ?? 0
}

type Filters = { query: string; isUnread: boolean; groupId: string }

/** Those that match, newest first, a page at a time. */
export function useNotifications({ query, isUnread, groupId }: Filters) {
  const queryClient = useQueryClient()
  const queryKey = [...listKey, { query, isUnread, groupId }]
  const list = useInfiniteQuery({
    queryKey,
    // The signal ends a search that another one overtakes.
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET('/api/v1/notifications', {
          signal,
          params: {
            query: {
              page: pageParam,
              ...(query && { q: query }),
              ...(isUnread && { read: false }),
              ...(groupId && { groupId }),
            },
          },
        }),
      ),
    // The list stays while a change of filter loads.
    placeholderData: keepPreviousData,
    initialPageParam: 0,
    getNextPageParam: ({ page }) =>
      page.number + 1 < page.totalPages ? page.number + 1 : undefined,
    select: ({ pages }) => ({
      total: pages.at(-1)?.page.totalElements ?? 0,
      // A new one moves the rest, so one can come twice.
      notifications: [
        ...new Map(
          pages.flatMap(({ content }) => content.map((one) => [one.id, one])),
        ).values(),
      ],
    }),
  })
  return { ...list, showLess: () => keepFirstPage(queryClient, queryKey) }
}

/**
 * Changes them where they stand, as loading the list again could take a chosen
 * one away.
 */
function update(
  queryClient: QueryClient,
  change: (one: Notification) => Notification,
) {
  queryClient.setQueriesData<Pages>(
    { queryKey: listKey },
    (all) =>
      all && {
        ...all,
        pages: all.pages.map((page) => ({
          ...page,
          content: page.content.map(change),
        })),
      },
  )
  void queryClient.invalidateQueries({ queryKey: countKey })
}

async function markRead(queryClient: QueryClient, notificationId: string) {
  const read = await unwrap(
    api.PATCH('/api/v1/notifications/{notificationId}/read', {
      params: { path: { notificationId } },
    }),
  )
  update(queryClient, (one) => (one.id === read.id ? read : one))
  return read
}

/**
 * Marks the one that is opened as read. The answer has all of it, also when it
 * is too old for the part of the list that is loaded.
 */
export function useOpened(id: string, isEnabled: boolean) {
  const queryClient = useQueryClient()
  return useQuery({
    enabled: isEnabled,
    queryKey: ['notifications', 'opened', id],
    queryFn: () => markRead(queryClient, id),
    staleTime: Infinity,
  })
}

export function useMarkRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => markRead(queryClient, id),
  })
}

export function useMarkAllRead(onDone: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => unwrap(api.PATCH('/api/v1/notifications/read-all')),
    onSuccess: () => {
      update(queryClient, (one) => ({ ...one, read: true }))
      onDone()
    },
  })
}
