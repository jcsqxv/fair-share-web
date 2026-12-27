import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'

type Schemas = components['schemas']
type Expense = Schemas['ExpenseDetailDTO']

const detailKey = (groupId: string, expenseId: string) => [
  'groups',
  groupId,
  'expenses',
  'detail',
  expenseId,
]

export function useExpense(groupId: string, expenseId: string) {
  return useQuery({
    queryKey: detailKey(groupId, expenseId),
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/expenses/{expenseId}', {
          params: { path: { groupId, expenseId } },
        }),
      ),
  })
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
