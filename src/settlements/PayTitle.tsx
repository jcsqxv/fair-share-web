import { useParams, useSearchParams } from 'react-router'

import { usePeople } from '@/balances/usePeople'
import { payTitle, proofTitle } from './payTitleText'
import { usePayee } from './usePayee'
import { usePayment } from './usePayment'

/** What the bar above the form says. */
export function PayTitle() {
  const { id = '', settlementId } = useParams()
  return settlementId ? (
    <ProofTitle groupId={id} paymentId={settlementId} />
  ) : (
    <NewTitle groupId={id} />
  )
}

function NewTitle({ groupId }: { groupId: string }) {
  const [search] = useSearchParams()
  return payTitle(usePayee(groupId, search.get('to') ?? '').to?.name)
}

type ProofTitleProps = { groupId: string; paymentId: string }

function ProofTitle({ groupId, paymentId }: ProofTitleProps) {
  const { nameOf } = usePeople(groupId)
  const recipient = usePayment(groupId, paymentId).data?.recipient
  return proofTitle(recipient && nameOf(recipient.id, recipient.displayName))
}
