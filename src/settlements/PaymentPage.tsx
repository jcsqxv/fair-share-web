import { useParams } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { useBalances } from '@/balances/useBalances'
import { usePeople } from '@/balances/usePeople'
import { useComments } from '@/comments/useComments'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { useGroup } from '@/groups/useGroup'
import { useReadByOpening } from '@/notifications/kinds'
import { PaymentView } from './PaymentView'
import { usePayment, usePaymentName } from './usePayment'

export function PaymentPage() {
  const { settlementId } = useParams()
  // The comments on one payment must not show at another while they load.
  return <OnePayment key={settlementId} />
}

function OnePayment() {
  const { id = '', settlementId = '' } = useParams()
  const payment = usePayment(id, settlementId)
  // For what is shown below. Asked for here, it doesn't wait for the payment.
  useBalances(id)
  const comments = useComments({
    kind: 'payment',
    groupId: id,
    id: settlementId,
  })
  const name = usePaymentName(id, settlementId) ?? 'Payment'
  const { group } = useGroup(id)
  const { you } = usePeople(id)
  useReadByOpening(
    id,
    { resourceId: settlementId },
    Boolean(payment.data && group.data && you),
  )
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
      comments={comments}
      onReload={async () => (await payment.refetch()).data}
    />
  )
}
