import {
  useMutation,
  useMutationState,
  useQueryClient,
} from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'
import { detailKey, reload } from './useExpense'

type Expense = components['schemas']['ExpenseDetailDTO']

/** A payer's proof, or the expense's receipt when there is no `payerId`. */
export type PhotoOf = { groupId: string; expenseId: string; payerId?: string }

type SentPhoto = PhotoOf & {
  photo: File
  /** Chosen in the form, so it follows an expense that was just saved. */
  withExpense?: boolean
}

const photoKey = ['expense-photo']

/**
 * Sends a photo, replacing the one there may be. It carries on when the page
 * it started on closes: `useSentPhoto` tells the next one how it went.
 */
export function useSendPhoto() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: photoKey,
    networkMode: 'always',
    // Keeps a photo that failed for as long as someone may try it again.
    gcTime: 30 * 60_000,
    mutationFn: ({ groupId, expenseId, payerId, photo }: SentPhoto) => {
      const form = new FormData()
      form.append('file', photo)
      const request = {
        // The generated types have text where a file goes.
        body: { file: photo.name },
        bodySerializer: () => form,
      }
      return unwrap(
        payerId
          ? api.POST(
              '/api/v1/groups/{groupId}/expenses/{expenseId}/payers/{userId}/proof',
              {
                params: { path: { groupId, expenseId, userId: payerId } },
                ...request,
              },
            )
          : api.POST('/api/v1/groups/{groupId}/expenses/{expenseId}/receipt', {
              params: { path: { groupId, expenseId } },
              ...request,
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
export function useSentPhoto({ expenseId, payerId }: PhotoOf) {
  return useMutationState({
    filters: { mutationKey: photoKey },
    select: ({ state }) => ({
      status: state.status,
      error: state.error,
      sent: state.variables as SentPhoto | undefined,
    }),
  }).findLast(
    ({ sent }) => sent?.expenseId === expenseId && sent.payerId === payerId,
  )
}

export function useRemovePhoto({ groupId, expenseId, payerId }: PhotoOf) {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: () =>
      unwrap(
        payerId
          ? api.DELETE(
              '/api/v1/groups/{groupId}/expenses/{expenseId}/payers/{userId}/proof',
              { params: { path: { groupId, expenseId, userId: payerId } } },
            )
          : api.DELETE(
              '/api/v1/groups/{groupId}/expenses/{expenseId}/receipt',
              { params: { path: { groupId, expenseId } } },
            ),
      ),
    onSuccess: () => {
      queryClient.setQueryData<Expense>(
        detailKey(groupId, expenseId),
        (expense) =>
          expense &&
          (payerId
            ? {
                ...expense,
                payers: expense.payers.map((payer) =>
                  payer.userId === payerId
                    ? { ...payer, proofUrl: null }
                    : payer,
                ),
              }
            : { ...expense, receiptUrl: null }),
      )
      reload(queryClient, groupId)
    },
  })
}
