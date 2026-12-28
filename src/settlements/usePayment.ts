import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import { toDoKey } from '@/groups/useToDo'
import type { components } from '@/api/schema'
import { usePeople } from '@/balances/usePeople'

type Payment = components['schemas']['SettlementDTO']

export const paymentKey = (groupId: string, paymentId: string) => [
  'groups',
  groupId,
  'settlements',
  'detail',
  paymentId,
]

/** Reloads what a payment changes: the payments and everyone's balances. */
export function reload(queryClient: QueryClient, groupId: string) {
  for (const queryKey of [
    ['groups', groupId, 'settlements'],
    ['groups', groupId, 'balances'],
    ['groups', 'list'],
    toDoKey,
  ]) {
    void queryClient.invalidateQueries({ queryKey })
  }
}

/** Asks for nothing while there is no `paymentId`. */
export function usePayment(groupId: string, paymentId = '') {
  return useQuery({
    enabled: Boolean(paymentId),
    queryKey: paymentKey(groupId, paymentId),
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/groups/{groupId}/settlements/{settlementId}', {
          params: { path: { groupId, settlementId: paymentId } },
        }),
      ),
  })
}

/** What to call a payment, once it's known. */
export function usePaymentName(groupId: string, paymentId = '') {
  const { data: payment } = usePayment(groupId, paymentId)
  const { you, nameOf } = usePeople(groupId)
  if (!payment || !you) return undefined
  const { payer, recipient } = payment
  return payer.id === you
    ? `Your payment to ${nameOf(recipient.id, recipient.displayName)}`
    : `${nameOf(payer.id, payer.displayName)}’s payment`
}

/** What can happen to a payment that waits. Nothing changes it after that. */
export type Answer =
  { kind: 'confirm' } | { kind: 'dispute'; reason: string } | { kind: 'cancel' }

export function useAnswer(
  { groupId, id }: Payment,
  onAnswered: (answer: Answer) => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: (answer: Answer): Promise<Payment> => {
      const params = { path: { groupId, settlementId: id } }
      const url = '/api/v1/groups/{groupId}/settlements/{settlementId}' as const
      switch (answer.kind) {
        case 'confirm':
          return unwrap(api.POST(`${url}/confirm`, { params }))
        case 'cancel':
          return unwrap(api.POST(`${url}/cancel`, { params }))
        case 'dispute':
          return unwrap(
            api.POST(`${url}/dispute`, {
              params,
              body: { reason: answer.reason },
            }),
          )
      }
    },
    // After a failure too, as it may have been answered.
    onSettled: () => reload(queryClient, groupId),
    onSuccess: (payment, answer) => {
      queryClient.setQueryData(paymentKey(groupId, id), payment)
      onAnswered(answer)
    },
  })
}
