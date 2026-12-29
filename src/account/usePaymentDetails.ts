import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'

type Schemas = components['schemas']
export type PaymentDetail = Schemas['PaymentDetailDTO']
type Request = Schemas['PaymentDetailRequest']

/** The most an account can have, by the API's rules. */
export const MOST_DETAILS = 5

const url = '/api/v1/account/payment-details'
const queryKey = ['account', 'payment-details']

/** Where the person gets paid, in the order they added it. */
export const useOwnPaymentDetails = () =>
  useQuery({ queryKey, queryFn: () => unwrap(api.GET(url)) })

const at = (paymentDetailId: string) => ({
  params: { path: { paymentDetailId } },
})

/** Adds one, or changes the one with that id. */
export function useSavePaymentDetail(
  id: string | undefined,
  onSaved: () => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: Request) =>
      unwrap(
        id
          ? api.PUT(`${url}/{paymentDetailId}`, { ...at(id), body })
          : api.POST(url, { body }),
      ),
    onSuccess: async (saved) => {
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData<PaymentDetail[]>(queryKey, (before) =>
        id
          ? before?.map((one) => (one.id === id ? saved : one))
          : before && [...before, saved],
      )
      onSaved()
    },
    // After a failure too, as another tab may have changed something first.
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  })
}

export function useRemovePaymentDetail(
  id: string | undefined,
  onRemoved: () => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      unwrap(api.DELETE(`${url}/{paymentDetailId}`, at(id ?? ''))),
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData<PaymentDetail[]>(queryKey, (before) =>
        before?.filter((one) => one.id !== id),
      )
      onRemoved()
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  })
}
