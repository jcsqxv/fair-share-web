import { useMutation, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'
import { shrinkPhoto } from '@/components/shrinkPhoto'
import { paymentKey, reload } from './usePayment'

type Schemas = components['schemas']

export type NewPayment = {
  body: Schemas['SettlementRequest']
  /** The proof, when `body` has no reference. The API takes only one. */
  photo?: File | undefined
  /** Lets the API recognise a repeat, so it records the payment only once. */
  idempotencyKey: string
}

/** Records a payment the person made outside the app. */
export function usePay(
  groupId: string,
  onPaid: (payment: Schemas['SettlementDTO']) => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    // Offline it would otherwise wait, and send itself later on.
    networkMode: 'always',
    mutationFn: async ({ body, photo, idempotencyKey }: NewPayment) => {
      const params = {
        path: { groupId },
        header: { 'Idempotency-Key': idempotencyKey },
      }
      const url = '/api/v1/groups/{groupId}/settlements'
      if (!photo) return unwrap(api.POST(url, { params, body }))
      const form = new FormData()
      form.append(
        'settlement',
        new Blob([JSON.stringify(body)], { type: 'application/json' }),
      )
      form.append('proof', await shrinkPhoto(photo))
      return unwrap(api.POST(url, { params, body, bodySerializer: () => form }))
    },
    // After a failure too, as the payment may have been recorded.
    onSettled: () => reload(queryClient, groupId),
    onSuccess: (payment) => {
      queryClient.setQueryData(paymentKey(groupId, payment.id), payment)
      onPaid(payment)
    },
  })
}
