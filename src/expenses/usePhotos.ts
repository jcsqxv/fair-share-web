import {
  useMutation,
  useMutationState,
  useQueryClient,
} from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'
import { detailKey, reload } from './useExpense'

type Expense = components['schemas']['ExpenseDetailDTO']

/** The expense whose receipt it is. */
export type PhotoOf = { groupId: string; expenseId: string }

type SentPhoto = PhotoOf & {
  photo: File
  /** Chosen in the form, so it follows an expense that was just saved. */
  withExpense?: boolean
}

const photoKey = ['expense-photo']

/**
 * Sends a receipt, replacing the one there may be. It carries on when the page
 * it started on closes: `useSentPhoto` tells the next one how it went.
 */
export function useSendPhoto() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: photoKey,
    networkMode: 'always',
    // Keeps a photo that failed for as long as someone may try it again.
    gcTime: 30 * 60_000,
    mutationFn: ({ groupId, expenseId, photo }: SentPhoto) => {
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

/** The last photo sent for this since the app was opened. */
export function useSentPhoto({ expenseId }: PhotoOf) {
  return useMutationState({
    filters: { mutationKey: photoKey },
    select: ({ state }) => ({
      status: state.status,
      error: state.error,
      sent: state.variables as SentPhoto | undefined,
    }),
  }).findLast(({ sent }) => sent?.expenseId === expenseId)
}

export function useRemovePhoto({ groupId, expenseId }: PhotoOf) {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: () =>
      unwrap(
        api.DELETE('/api/v1/groups/{groupId}/expenses/{expenseId}/receipt', {
          params: { path: { groupId, expenseId } },
        }),
      ),
    onSuccess: () => {
      queryClient.setQueryData<Expense>(
        detailKey(groupId, expenseId),
        (expense) => expense && { ...expense, receiptUrl: null },
      )
      reload(queryClient, groupId)
    },
  })
}
