import {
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
import { usePagedList } from '@/lists/usePagedList'

type Schemas = components['schemas']
export type Notification = Schemas['NotificationDTO']
type Pages = InfiniteData<{ content: Notification[] }>

const countKey = ['notifications', 'unread-count']
const listKey = ['notifications', 'list']
const newestKey = ['notifications', 'newest']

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

/** The number as it was last loaded, without asking for it. */
export function useLoadedCount(): number | undefined {
  return useQuery<Schemas['UnreadCountDTO']>({
    queryKey: countKey,
    enabled: false,
  }).data?.count
}

/** Which of a group's notifications: those about one thing, or of some kinds. */
type Some = {
  groupId: string
  resourceId?: string
  type?: Notification['type'][]
}

/**
 * Marks them as read without being asked to. A failure says nothing, as the
 * person did nothing that could have failed.
 */
export function markSeen(queryClient: QueryClient, query: Some) {
  unwrap(
    api.PATCH('/api/v1/notifications/read-all', { params: { query } }),
  ).then(
    ({ updated }) => {
      if (updated === 0) return
      for (const queryKey of [countKey, listKey, newestKey])
        void queryClient.invalidateQueries({ queryKey })
    },
    () => undefined,
  )
}

type Filters = { query: string; isUnread: boolean; groupId: string }

/** Those that match, newest first, a page at a time. */
export function useNotifications(
  { query, isUnread, groupId }: Filters,
  isEnabled = true,
) {
  const queryKey = [...listKey, { query, isUnread, groupId }]
  return usePagedList({
    queryKey,
    isEnabled,
    load: (page, signal) =>
      unwrap(
        api.GET('/api/v1/notifications', {
          signal,
          params: {
            query: {
              page,
              ...(query && { q: query }),
              ...(isUnread && { read: false }),
              ...(groupId && { groupId }),
            },
          },
        }),
      ),
  })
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
    // It stays unread when more was added to it at that moment. Then it's only
    // marked again once the person opens it again.
    staleTime: ({ state }) => (state.data?.read === false ? 0 : Infinity),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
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
      // The unread ones that weren't loaded are read as well now.
      void queryClient.invalidateQueries({ queryKey: listKey })
      onDone()
    },
  })
}

/** The newest unread ones, asked for each time they're looked at. */
export function useNewestUnread() {
  return useQuery({
    queryKey: newestKey,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const page = await unwrap(
        api.GET('/api/v1/notifications', {
          signal,
          params: { query: { read: false, size: 5 } },
        }),
      )
      return page.content
    },
  })
}
