import {
  useMutation,
  useMutationState,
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

const detailKey = (groupId: string, expenseId: string) => [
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
  const you = useAccount().data?.id
  const { isAdmin, canChange } = useGroup(groupId)
  return (
    canChange &&
    expense !== undefined &&
    !expense.deleted &&
    (isAdmin || expense.createdBy.id === you)
  )
}

/** Reloads what an expense changes: the lists, everyone's balances, itself. */
function reload(queryClient: QueryClient, groupId: string) {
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

const receiptKey = ['receipt']

type Receipt = { groupId: string; expenseId: string; photo: File }

/**
 * Sends a receipt, replacing the one there may be. It carries on when the page
 * it started on closes: `useSentReceipt` tells the next one how it went.
 */
export function useSendReceipt() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: receiptKey,
    networkMode: 'always',
    // Keeps a photo that failed for as long as someone may try it again.
    gcTime: 30 * 60_000,
    mutationFn: ({ groupId, expenseId, photo }: Receipt) => {
      const form = new FormData()
      form.append('file', photo)
      return unwrap(
        api.POST('/api/v1/groups/{groupId}/expenses/{expenseId}/receipt', {
          params: { path: { groupId, expenseId } },
          // The generated types have text where a file goes.
          body: { file: photo.name },
          bodySerializer: () => form,
        }),
      )
    },
    onSuccess: (expense, { groupId, expenseId }) => {
      queryClient.setQueryData(detailKey(groupId, expenseId), expense)
      reload(queryClient, groupId)
    },
  })
}

/** The last receipt sent for an expense since the app was opened. */
export function useSentReceipt(expenseId: string) {
  return useMutationState({
    filters: { mutationKey: receiptKey },
    select: ({ state }) => ({
      status: state.status,
      error: state.error,
      receipt: state.variables as Receipt | undefined,
    }),
  }).findLast(({ receipt }) => receipt?.expenseId === expenseId)
}
