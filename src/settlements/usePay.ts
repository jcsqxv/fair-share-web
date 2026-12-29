import { useMutation, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'
import { shrinkPhoto } from '@/components/shrinkPhoto'
import { paymentKey, reload } from './usePayment'

type Schemas = components['schemas']
type Payment = Schemas['SettlementDTO']

type Sent<Body> = {
  body: Body
  /** The proof, when `body` has no reference. The API takes only one. */
  photo?: File | undefined
  /** Lets the API recognise a repeat, so it records the payment only once. */
  idempotencyKey: string
}

/** Records a payment the person made outside the app. */
export function usePay(groupId: string, onPaid: (payment: Payment) => void) {
  const url = '/api/v1/groups/{groupId}/settlements'
  return useSend(
    groupId,
    (body: Schemas['SettlementRequest'], header, form) => {
      const params = { path: { groupId }, header }
      return unwrap(api.POST(url, { params, body, ...form }))
    },
    onPaid,
  )
}

/** Sends new proof of a payment that didn't arrive. */
export function useSendProof(
  { groupId, id }: Pick<Payment, 'groupId' | 'id'>,
  onSent: (payment: Payment) => void,
) {
  const url = '/api/v1/groups/{groupId}/settlements/{settlementId}/proof'
  return useSend(
    groupId,
    (body: Schemas['NewProofRequest'], header, form) => {
      const params = { path: { groupId, settlementId: id }, header }
      return unwrap(api.POST(url, { params, body, ...form }))
    },
    onSent,
  )
}

type Send<Body> = (
  body: Body,
  header: { 'Idempotency-Key': string },
  /** Takes the body's place when there is a photo. */
  form: { bodySerializer?: () => FormData },
) => Promise<Payment>

function useSend<Body>(
  groupId: string,
  send: Send<Body>,
  onSent: (payment: Payment) => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    // Offline it would otherwise wait, and send itself later on.
    networkMode: 'always',
    mutationFn: async ({ body, photo, idempotencyKey }: Sent<Body>) => {
      const header = { 'Idempotency-Key': idempotencyKey }
      if (!photo) return send(body, header, {})
      const form = new FormData()
      form.append(
        'settlement',
        new Blob([JSON.stringify(body)], { type: 'application/json' }),
      )
      form.append('proof', await shrinkPhoto(photo))
      return send(body, header, { bodySerializer: () => form })
    },
    // After a failure too, as it may have been recorded.
    onSettled: () => reload(queryClient, groupId),
    onSuccess: (payment) => {
      queryClient.setQueryData(paymentKey(groupId, payment.id), payment)
      onSent(payment)
    },
  })
}
