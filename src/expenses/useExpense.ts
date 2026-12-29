import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'

import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'
import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'
import { useGroup } from '@/groups/useGroup'

type Schemas = components['schemas']
type Expense = Schemas['ExpenseDetailDTO']

export const detailKey = (groupId: string, expenseId: string) => [
  'groups',
  groupId,
  'expenses',
  'detail',
  expenseId,
]

export const load = (groupId: string, expenseId: string) =>
  unwrap(
    api.GET('/api/v1/groups/{groupId}/expenses/{expenseId}', {
      params: { path: { groupId, expenseId } },
    }),
  )

/** Asks for nothing while there is no `expenseId`. */
export function useExpense(groupId: string, expenseId = '') {
  return useQuery({
    enabled: Boolean(expenseId),
    queryKey: detailKey(groupId, expenseId),
    queryFn: () => load(groupId, expenseId),
  })
}

/** Loads it as it is now, for someone who asked to see that. */
export function useLoadExpense(
  groupId: string,
  expenseId: string,
  onLoaded: (expense: Expense) => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: () => load(groupId, expenseId),
    onSuccess: (expense) => {
      queryClient.setQueryData(detailKey(groupId, expenseId), expense)
      onLoaded(expense)
    },
  })
}

/** Whether the person may edit and delete it: its creator, or an admin. */
export function useCanChange(groupId: string, expense: Expense | undefined) {
  const isTheirs = useIsTheirs(groupId, expense)
  return isTheirs && expense?.deleted === false
}

/** Whether they may put it back, which is up to the same people. */
export function useCanRestore(groupId: string, expense: Expense | undefined) {
  const isTheirs = useIsTheirs(groupId, expense)
  return isTheirs && expense?.deleted === true
}

function useIsTheirs(groupId: string, expense: Expense | undefined) {
  const you = useAccount().data?.id
  const { isAdmin, canChange } = useGroup(groupId)
  return (
    canChange &&
    expense !== undefined &&
    (isAdmin || expense.createdBy.id === you)
  )
}

/** Reloads what an expense changes: the lists, everyone's balances, itself. */
export function reload(queryClient: QueryClient, groupId: string) {
  for (const queryKey of [
    ['groups', groupId, 'expenses'],
    ['groups', groupId, 'balances'],
    ['groups', 'list'],
  ]) {
    void queryClient.invalidateQueries({ queryKey })
  }
}

const put = (groupId: string, id: string, body: Schemas['ExpenseRequest']) =>
  unwrap(
    api.PUT('/api/v1/groups/{groupId}/expenses/{expenseId}', {
      params: { path: { groupId, expenseId: id } },
      body,
    }),
  )

async function remove(groupId: string, expenseId: string) {
  try {
    await unwrap(
      api.DELETE('/api/v1/groups/{groupId}/expenses/{expenseId}', {
        params: { path: { groupId, expenseId } },
      }),
    )
  } catch (error) {
    // Already gone, perhaps from a try whose answer never came back.
    if (!(error instanceof ApiError && error.code === 'EXPENSE_NOT_FOUND'))
      throw error
  }
}

/** Brings it back as it was. Doing it twice does no harm. */
const restore = (groupId: string, expenseId: string) =>
  unwrap(
    api.POST('/api/v1/groups/{groupId}/expenses/{expenseId}/restore', {
      params: { path: { groupId, expenseId } },
    }),
  )

/** Takes back what was just done to an expense, also from another page. */
export function useUndoExpense(groupId: string) {
  const queryClient = useQueryClient()
  const undo = async (id: string, step: () => Promise<Expense | void>) => {
    try {
      const expense = await step()
      if (expense) queryClient.setQueryData(detailKey(groupId, id), expense)
    } finally {
      // After a failure too, to show what is really saved.
      reload(queryClient, groupId)
    }
  }
  return {
    added: (id: string) => undo(id, () => remove(groupId, id)),
    edited: (id: string, before: Schemas['ExpenseRequest']) =>
      undo(id, () => put(groupId, id, before)),
    deleted: (id: string) => undo(id, () => restore(groupId, id)),
  }
}

type NewExpense = {
  body: Schemas['ExpenseRequest']
  /** Lets the API recognise a repeat, so it adds the expense only once. */
  idempotencyKey: string
}

export function useAddExpense(
  groupId: string,
  onAdded: (expense: Expense) => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    // Offline it would otherwise wait, and send itself later on.
    networkMode: 'always',
    mutationFn: ({ body, idempotencyKey }: NewExpense) =>
      unwrap(
        api.POST('/api/v1/groups/{groupId}/expenses', {
          params: {
            path: { groupId },
            header: { 'Idempotency-Key': idempotencyKey },
          },
          body,
        }),
      ),
    // After a failure too, as the expense may have been saved.
    onSettled: () => reload(queryClient, groupId),
    onSuccess: (expense) => {
      queryClient.setQueryData(detailKey(groupId, expense.id), expense)
      onAdded(expense)
    },
  })
}

type Edit = {
  body: Schemas['ExpenseRequest']
  /**
   * What the edit was made on. The API refuses it when that has changed since,
   * unless it's to replace the newest one, whatever that is.
   */
  before: Expense | 'newest'
}

export function useEditExpense(
  groupId: string,
  expenseId: string,
  /** Also given the expense that was replaced. */
  onSaved: (expense: Expense, before: Expense) => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: async ({ body, before: on }: Edit) => {
      const before = on === 'newest' ? await load(groupId, expenseId) : on
      const { version } = before
      const expense = await put(groupId, expenseId, { ...body, version })
      return { expense, before }
    },
    onSettled: () => reload(queryClient, groupId),
    onSuccess: ({ expense, before }) => {
      queryClient.setQueryData(detailKey(groupId, expenseId), expense)
      onSaved(expense, before)
    },
  })
}

export function useDeleteExpense(
  groupId: string,
  expenseId: string,
  onDeleted: () => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: () => remove(groupId, expenseId),
    onSettled: () => reload(queryClient, groupId),
    onSuccess: onDeleted,
  })
}

export function useRestoreExpense(
  groupId: string,
  expenseId: string,
  onRestored: () => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: () => restore(groupId, expenseId),
    onSettled: () => reload(queryClient, groupId),
    onSuccess: (expense) => {
      queryClient.setQueryData(detailKey(groupId, expenseId), expense)
      onRestored()
    },
  })
}
