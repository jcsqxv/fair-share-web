import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'

import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'
import { useGroup } from '@/groups/useGroup'

type Schemas = components['schemas']
type Recurring = Schemas['RecurringExpenseDTO']
type Request = Schemas['RecurringExpenseRequest']

const allKey = (groupId: string) => ['groups', groupId, 'recurring']
const detailKey = (groupId: string, id: string) => [
  ...allKey(groupId),
  'detail',
  id,
]
const MOST = 100

/** Those that aren't stopped: the next one first, and paused ones last. */
export function useRecurringList(groupId: string) {
  return useQuery({
    queryKey: [...allKey(groupId), 'list'],
    queryFn: async () => {
      const all: Recurring[] = []
      // The API can neither leave out the stopped ones nor put paused ones last.
      for (let page = 0, pages = 1; page < pages; page++) {
        const answer = await unwrap(
          api.GET('/api/v1/groups/{groupId}/recurring-expenses', {
            params: { path: { groupId }, query: { page, size: MOST } },
          }),
        )
        all.push(...answer.content)
        pages = answer.page.totalPages
      }
      return all
    },
    select: (all) =>
      all
        .filter(({ status }) => status !== 'ENDED')
        .toSorted(
          (a, b) =>
            Number(a.status === 'PAUSED') - Number(b.status === 'PAUSED') ||
            (a.nextDueDate ?? '').localeCompare(b.nextDueDate ?? '') ||
            a.title.localeCompare(b.title),
        ),
  })
}

const load = (groupId: string, id: string) =>
  unwrap(
    api.GET('/api/v1/groups/{groupId}/recurring-expenses/{id}', {
      params: { path: { groupId, id } },
    }),
  )

/** Asks for nothing while there is no `id`. */
export function useRecurring(groupId: string, id = '') {
  return useQuery({
    enabled: Boolean(id),
    queryKey: detailKey(groupId, id),
    queryFn: () => load(groupId, id),
  })
}

/** Whether the person may change it: whoever set it up, or an admin. */
export function useCanChangeRecurring(
  groupId: string,
  recurring: Recurring | undefined,
) {
  const you = useAccount().data?.id
  const { isAdmin, canChange } = useGroup(groupId)
  return (
    canChange &&
    recurring !== undefined &&
    recurring.status !== 'ENDED' &&
    (isAdmin || recurring.createdBy.id === you)
  )
}

const keep = (
  queryClient: QueryClient,
  groupId: string,
  recurring: Recurring,
) => queryClient.setQueryData(detailKey(groupId, recurring.id), recurring)

/** Loads it as it is now, for someone who asked to see that. */
export function useLoadRecurring(
  groupId: string,
  id: string,
  onLoaded: (recurring: Recurring) => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: () => load(groupId, id),
    onSuccess: (recurring) => {
      keep(queryClient, groupId, recurring)
      onLoaded(recurring)
    },
  })
}

type NewRecurring = { body: Request; idempotencyKey: string }

export function useAddRecurring(
  groupId: string,
  onAdded: (recurring: Recurring) => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    // Offline it would otherwise wait, and send itself later on.
    networkMode: 'always',
    mutationFn: ({ body, idempotencyKey }: NewRecurring) =>
      unwrap(
        api.POST('/api/v1/groups/{groupId}/recurring-expenses', {
          params: {
            path: { groupId },
            header: { 'Idempotency-Key': idempotencyKey },
          },
          body,
        }),
      ),
    // After a failure too, as it may have been saved.
    onSettled: () =>
      void queryClient.invalidateQueries({ queryKey: allKey(groupId) }),
    onSuccess: (recurring) => {
      keep(queryClient, groupId, recurring)
      onAdded(recurring)
    },
  })
}

const put = (groupId: string, id: string, body: Request) =>
  unwrap(
    api.PUT('/api/v1/groups/{groupId}/recurring-expenses/{id}', {
      params: { path: { groupId, id } },
      body,
    }),
  )

type Edit = {
  /** What to send, given the one it replaces. */
  toBody: (before: Recurring) => Request
  /**
   * What the edit was made on. The API refuses it when that has changed since,
   * unless it's to replace the newest one, whatever that is.
   */
  before: Recurring | 'newest'
}

export function useEditRecurring(
  groupId: string,
  id: string,
  /** Also given the one that was replaced. */
  onSaved: (recurring: Recurring, before: Recurring) => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: async ({ toBody, before: on }: Edit) => {
      const before = on === 'newest' ? await load(groupId, id) : on
      const { version } = before
      const body = { ...toBody(before), version }
      return { recurring: await put(groupId, id, body), before }
    },
    onSettled: () =>
      void queryClient.invalidateQueries({ queryKey: allKey(groupId) }),
    onSuccess: ({ recurring, before }) => {
      keep(queryClient, groupId, recurring)
      onSaved(recurring, before)
    },
  })
}

/** Takes back what was just done to it, also from another page. */
export function useUndoRecurring(groupId: string, id: string) {
  const queryClient = useQueryClient()
  const undo = async (step: () => Promise<Recurring>) => {
    try {
      keep(queryClient, groupId, await step())
    } finally {
      void queryClient.invalidateQueries({ queryKey: allKey(groupId) })
    }
  }
  return {
    edited: (before: Request) => undo(() => put(groupId, id, before)),
    paused: () => undo(() => unwrap(steps.resume(groupId, id))),
  }
}

const steps = {
  pause: (groupId: string, id: string) =>
    api.POST('/api/v1/groups/{groupId}/recurring-expenses/{id}/pause', {
      params: { path: { groupId, id } },
    }),
  resume: (groupId: string, id: string) =>
    api.POST('/api/v1/groups/{groupId}/recurring-expenses/{id}/resume', {
      params: { path: { groupId, id } },
    }),
  end: (groupId: string, id: string) =>
    api.POST('/api/v1/groups/{groupId}/recurring-expenses/{id}/end', {
      params: { path: { groupId, id } },
    }),
}

export type Step = {
  to: keyof typeof steps
  /** What to change before that, so that it can go on. */
  change?: Request
}

/** Pauses it, starts it again or stops it for good. */
export function useRecurringStep(
  groupId: string,
  id: string,
  onDone: (step: Step, recurring: Recurring) => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: async ({ to, change }: Step) => {
      // Kept at once, as the step after it can still fail.
      if (change) keep(queryClient, groupId, await put(groupId, id, change))
      return unwrap(steps[to](groupId, id))
    },
    onSettled: () =>
      void queryClient.invalidateQueries({ queryKey: allKey(groupId) }),
    onSuccess: (recurring, step) => {
      keep(queryClient, groupId, recurring)
      onDone(step, recurring)
    },
  })
}
