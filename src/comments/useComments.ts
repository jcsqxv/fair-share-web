import {
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'
import { detailKey } from '@/expenses/useExpense'
import { usePagedList } from '@/lists/usePagedList'
import { paymentKey } from '@/settlements/usePayment'

export type Comment = components['schemas']['CommentDTO']
type Pages = InfiniteData<components['schemas']['PagedModelCommentDTO']>

/** The expense or payment that comments are about. */
export type Subject = {
  kind: 'expense' | 'payment'
  groupId: string
  id: string
}

const subjectKey = ({ kind, groupId, id }: Subject) =>
  kind === 'expense' ? detailKey(groupId, id) : paymentKey(groupId, id)

// Under what they are about, so that reloading that reloads them as well.
const commentsKey = (subject: Subject) => [...subjectKey(subject), 'comments']

/** Reloads the comments and their numbers. They change nothing else. */
function reload(queryClient: QueryClient, subject: Subject) {
  const { kind, groupId } = subject
  const lists = kind === 'expense' ? 'expenses' : 'settlements'
  for (const queryKey of [
    subjectKey(subject),
    ['groups', groupId, lists, 'list'],
  ]) {
    void queryClient.invalidateQueries({ queryKey })
  }
}

/** Newest first, a page at a time. */
export function useComments(subject: Subject) {
  const { kind, groupId, id } = subject
  return usePagedList<Comment>({
    queryKey: commentsKey(subject),
    // A notification can lead here right after the page was last open.
    staleTime: 0,
    load: (page, signal) =>
      unwrap(
        kind === 'expense'
          ? api.GET('/api/v1/groups/{groupId}/expenses/{expenseId}/comments', {
              signal,
              params: { path: { groupId, expenseId: id }, query: { page } },
            })
          : api.GET(
              '/api/v1/groups/{groupId}/settlements/{settlementId}/comments',
              {
                signal,
                params: {
                  path: { groupId, settlementId: id },
                  query: { page },
                },
              },
            ),
      ),
  })
}

export type CommentList = ReturnType<typeof useComments>

type NewComment = {
  text: string
  /** Lets the API recognise a repeat, so it adds the comment only once. */
  idempotencyKey: string
}

export function useAddComment(subject: Subject, onAdded: () => void) {
  const queryClient = useQueryClient()
  const { kind, groupId, id } = subject
  return useMutation({
    // Offline it would otherwise wait, and send itself later on.
    networkMode: 'always',
    mutationFn: ({ text, idempotencyKey }: NewComment) => {
      const header = { 'Idempotency-Key': idempotencyKey }
      return unwrap(
        kind === 'expense'
          ? api.POST('/api/v1/groups/{groupId}/expenses/{expenseId}/comments', {
              params: { path: { groupId, expenseId: id }, header },
              body: { text },
            })
          : api.POST(
              '/api/v1/groups/{groupId}/settlements/{settlementId}/comments',
              {
                params: { path: { groupId, settlementId: id }, header },
                body: { text },
              },
            ),
      )
    },
    onSuccess: (comment) => {
      queryClient.setQueryData<Pages>(
        commentsKey(subject),
        (all) =>
          all && {
            ...all,
            pages: all.pages.map((page, index) => ({
              ...page,
              content: [
                ...(index === 0 ? [comment] : []),
                // It can be there already, after a try without an answer.
                ...page.content.filter((one) => one.id !== comment.id),
              ],
            })),
          },
      )
      onAdded()
    },
    onError: (error) => {
      // Such as a group that was archived since the page loaded.
      if (
        error instanceof ApiError &&
        error.status < 500 &&
        error.status !== 429
      ) {
        void queryClient.invalidateQueries({
          queryKey: ['groups', groupId, 'detail'],
        })
      }
    },
    // After a failure too, as it may have been added.
    onSettled: () => reload(queryClient, subject),
  })
}

export function useDeleteComment(
  subject: Subject,
  { id: commentId }: Comment,
  isOwn: boolean,
) {
  const queryClient = useQueryClient()
  const { kind, groupId, id } = subject
  return useMutation({
    networkMode: 'always',
    mutationFn: () =>
      unwrap(
        kind === 'expense'
          ? api.DELETE(
              '/api/v1/groups/{groupId}/expenses/{expenseId}/comments/{commentId}',
              { params: { path: { groupId, expenseId: id, commentId } } },
            )
          : api.DELETE(
              '/api/v1/groups/{groupId}/settlements/{settlementId}/comments/{commentId}',
              { params: { path: { groupId, settlementId: id, commentId } } },
            ),
      ),
    onSuccess: () =>
      queryClient.setQueryData<Pages>(
        commentsKey(subject),
        (all) =>
          all && {
            ...all,
            pages: all.pages.map((page) => ({
              ...page,
              content: page.content.map((one) =>
                one.id === commentId
                  ? {
                      ...one,
                      text: null,
                      canDelete: false,
                      deletion: isOwn ? 'BY_AUTHOR' : 'BY_ADMIN',
                    }
                  : one,
              ),
            })),
          },
      ),
    onSettled: () => reload(queryClient, subject),
  })
}
