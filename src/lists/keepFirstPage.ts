import type { InfiniteData, QueryClient, QueryKey } from '@tanstack/react-query'

/** Takes a list that was loaded a page at a time back to its first one. */
export const keepFirstPage = (queryClient: QueryClient, queryKey: QueryKey) =>
  queryClient.setQueryData<InfiniteData<unknown>>(
    queryKey,
    (all) =>
      all && {
        pages: all.pages.slice(0, 1),
        pageParams: all.pageParams.slice(0, 1),
      },
  )
