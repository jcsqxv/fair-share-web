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

/** Asks for nothing while there is no `expenseId`. */
export function useExpense(groupId: string, expenseId = '') {
  return useQuery({
    enabled: Boolean(expenseId),
    queryKey: detailKey(groupId, expenseId),
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/expenses/{expenseId}', {
          params: { path: { groupId, expenseId } },
        }),
      ),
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

export function useEditExpense(
  groupId: string,
  expenseId: string,
  onSaved: () => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: (body: Schemas['ExpenseRequest']) =>
      unwrap(
        api.PUT('/api/v1/groups/{groupId}/expenses/{expenseId}', {
          params: { path: { groupId, expenseId } },
          body,
        }),
      ),
    onSettled: () => reload(queryClient, groupId),
    onSuccess: (expense) => {
      queryClient.setQueryData(detailKey(groupId, expenseId), expense)
      onSaved()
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
    mutationFn: async () => {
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
    },
    onSettled: () => reload(queryClient, groupId),
    onSuccess: onDeleted,
  })
}

/** Brings a deleted expense back as it was. Doing it twice does no harm. */
export function useRestoreExpense(
  groupId: string,
  expenseId: string,
  onRestored: () => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: () =>
      unwrap(
        api.POST('/api/v1/groups/{groupId}/expenses/{expenseId}/restore', {
          params: { path: { groupId, expenseId } },
        }),
      ),
    onSettled: () => reload(queryClient, groupId),
    onSuccess: (expense) => {
      queryClient.setQueryData(detailKey(groupId, expenseId), expense)
      onRestored()
    },
  })
}
