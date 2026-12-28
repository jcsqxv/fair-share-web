import { useParams } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { usePeople } from '@/balances/usePeople'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { useGroup } from '@/groups/useGroup'
import { PaymentView } from './PaymentView'
import { usePayment, usePaymentName } from './usePayment'

export function PaymentPage() {
  const { id = '', settlementId = '' } = useParams()
  const payment = usePayment(id, settlementId)
  const name = usePaymentName(id, settlementId) ?? 'Payment'
  const { group } = useGroup(id)
  const { you } = usePeople(id)
  usePageTitle(name)

  if (payment.isLoadingError) {
    return (
      <ErrorState
        error={payment.error}
        what="this payment"
        onRetry={() => void payment.refetch()}
      />
    )
  }
  if (!payment.data || !group.data || !you) {
    return <Loading label="Loading the payment…" />
  }
  return (
    <PaymentView
      payment={payment.data}
      onReload={async () => (await payment.refetch()).data}
    />
  )
}
