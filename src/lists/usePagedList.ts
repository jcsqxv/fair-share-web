import {
  keepPreviousData,
  useInfiniteQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query'

import type { components } from '@/api/schema'
import { keepFirstPage } from './keepFirstPage'

type Page<Row> = {
  content: Row[]
  page: components['schemas']['PageMetadata']
}

type PagedListOptions<Row> = {
  /** With every filter in it. */
  queryKey: QueryKey
  /** Pass the signal on, as it ends a search that another one overtakes. */
  load: (page: number, signal: AbortSignal) => Promise<Page<Row>>
  staleTime?: number
  isEnabled?: boolean
}

/** A list that the API gives a page at a time. */
export function usePagedList<Row extends { id: string }>({
  queryKey,
  load,
  staleTime,
  isEnabled = true,
}: PagedListOptions<Row>) {
  const queryClient = useQueryClient()
  const list = useInfiniteQuery({
    enabled: isEnabled,
    queryKey,
    queryFn: ({ pageParam, signal }) => load(pageParam, signal),
    ...(staleTime !== undefined && { staleTime }),
    // The list stays while a change of filter loads.
    placeholderData: keepPreviousData,
    initialPageParam: 0,
    getNextPageParam: ({ page }) =>
      page.number + 1 < page.totalPages ? page.number + 1 : undefined,
    select: ({ pages }) => ({
      total: pages.at(-1)?.page.totalElements ?? 0,
      // One added between two pages moves the rest, so one comes twice.
      rows: [
        ...new Map(
          pages.flatMap(({ content }) => content.map((row) => [row.id, row])),
        ).values(),
      ],
    }),
  })
  return { ...list, showLess: () => keepFirstPage(queryClient, queryKey) }
}
