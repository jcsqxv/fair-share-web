import { useMutation, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import { ApiError } from '@/api/errors'
import type { components } from '@/api/schema'
import { detailKey, load, reload } from './useExpense'

type Expense = components['schemas']['ExpenseDetailDTO']

type Step =
  /** `version` is the one the person has seen. */
  | { kind: 'object'; reason: string; version: number }
  | { kind: 'answer'; id: string; answer: string }
  | { kind: 'accept' | 'insist'; id: string }

function send(groupId: string, expenseId: string, step: Step) {
  const path = { groupId, expenseId }
  const url =
    '/api/v1/groups/{groupId}/expenses/{expenseId}/objections' as const
  if (step.kind === 'object') {
    const { reason, version } = step
    return unwrap(
      api.POST(url, { params: { path }, body: { reason, version } }),
    )
  }
  const params = { path: { ...path, objectionId: step.id } }
  switch (step.kind) {
    case 'answer':
      return unwrap(
        api.POST(`${url}/{objectionId}/answer`, {
          params,
          body: { answer: step.answer },
        }),
      )
    case 'accept':
      return unwrap(api.POST(`${url}/{objectionId}/accept`, { params }))
    case 'insist':
      return unwrap(api.POST(`${url}/{objectionId}/insist`, { params }))
  }
}

/** Objects to an expense, or takes an objection further. Repeating is safe. */
export function useObjectionStep(
  { groupId, id }: Pick<Expense, 'groupId' | 'id'>,
  onDone: (step: Step) => void,
) {
  const queryClient = useQueryClient()
  const show = (expense: Expense) =>
    queryClient.setQueryData(detailKey(groupId, id), expense)
  return useMutation({
    networkMode: 'always',
    mutationFn: async (step: Step) => {
      try {
        return await send(groupId, id, step)
      } catch (error) {
        // Something changed since the page loaded. The message about it comes
        // with the expense as it is now, or without when that doesn't load.
        if (
          error instanceof ApiError &&
          error.status < 500 &&
          error.status !== 429
        ) {
          await load(groupId, id).then(show, () => undefined)
        }
        throw error
      }
    },
    onSuccess: (expense, step) => {
      onDone(step)
      show(expense)
    },
    // After a failure too, as it may have been saved.
    onSettled: () => reload(queryClient, groupId),
  })
}
