import {
  useMutation,
  useMutationState,
  useQueryClient,
} from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'
import { isOutdated } from './photoError'
import { detailKey, reload } from './useExpense'

type Expense = components['schemas']['ExpenseDetailDTO']

type PhotosOf = {
  groupId: string
  expenseId: string
  /** Chosen in the form, so they follow an expense that was just saved. */
  withExpense?: boolean
}

type SentPhoto = PhotosOf & {
  photo: File
  /** Lets the API recognise a repeat, so it adds the photo only once. */
  idempotencyKey: string
}

const photoKey = ['expense-photo']

/**
 * Sends a photo. It carries on when the page it started on closes:
 * `useSentPhotos` tells the next one how it went.
 */
function useSendPhoto() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: photoKey,
    // One after the other, which keeps their order.
    scope: { id: 'expense-photo' },
    networkMode: 'always',
    // Keeps a photo that failed for as long as someone may try it again.
    gcTime: 30 * 60_000,
    mutationFn: ({ groupId, expenseId, photo, idempotencyKey }: SentPhoto) => {
      const form = new FormData()
      form.append('file', photo)
      return unwrap(
        api.POST('/api/v1/groups/{groupId}/expenses/{expenseId}/photos', {
          params: {
            path: { groupId, expenseId },
            header: { 'Idempotency-Key': idempotencyKey },
          },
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
    onError: (error, { groupId }) => {
      if (isOutdated(error)) reload(queryClient, groupId)
    },
  })
}

/** Sends photos, each in a request of its own. */
export function useSendPhotos() {
  const { mutate } = useSendPhoto()
  return ({ photos, ...of }: PhotosOf & { photos: readonly File[] }) => {
    for (const photo of photos) {
      mutate({ ...of, photo, idempotencyKey: crypto.randomUUID() })
    }
  }
}

/** The photos still on their way to an expense, and the ones that failed. */
export function useSentPhotos({
  expenseId,
  withExpense = false,
}: Omit<PhotosOf, 'groupId'>) {
  const cache = useQueryClient().getMutationCache()
  const { mutate } = useSendPhoto()
  const all = useMutationState({
    filters: { mutationKey: photoKey },
    select: ({ state }) => ({
      status: state.status,
      error: state.error,
      sent: state.variables as SentPhoto | undefined,
    }),
  }).flatMap(({ sent, ...rest }) =>
    sent?.expenseId === expenseId && Boolean(sent.withExpense) === withExpense
      ? [{ ...rest, sent }]
      : [],
  )
  const failed = all.filter(({ status }) => status === 'error')

  function forget() {
    const keys = new Set(failed.map(({ sent }) => sent.idempotencyKey))
    for (const mutation of cache.findAll({
      mutationKey: photoKey,
      status: 'error',
    })) {
      const { idempotencyKey } = mutation.state.variables as SentPhoto
      if (keys.has(idempotencyKey)) cache.remove(mutation)
    }
  }
  return {
    pending: all.filter(({ status }) => status === 'pending').length,
    failed,
    forget,
    /** Sends these again, with the keys they had, and forgets the others. */
    retry: (photos: readonly SentPhoto[]) => {
      forget()
      for (const photo of photos) mutate(photo)
    },
  }
}

export function useRemovePhoto(
  groupId: string,
  expenseId: string,
  onRemoved: () => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: async (photoId: string) => {
      try {
        await unwrap(
          api.DELETE(
            '/api/v1/groups/{groupId}/expenses/{expenseId}/photos/{photoId}',
            { params: { path: { groupId, expenseId, photoId } } },
          ),
        )
      } catch (error) {
        // Already gone, perhaps from a try whose answer never came back.
        if (!(error instanceof ApiError && error.code === 'PHOTO_NOT_FOUND'))
          throw error
      }
    },
    onSuccess: (_, photoId) => {
      queryClient.setQueryData<Expense>(
        detailKey(groupId, expenseId),
        (expense) =>
          expense && {
            ...expense,
            photos: expense.photos.filter(({ id }) => id !== photoId),
          },
      )
      onRemoved()
    },
    onSettled: () => reload(queryClient, groupId),
  })
}
