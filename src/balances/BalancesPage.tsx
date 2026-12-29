import { useParams } from 'react-router'

import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { useReadByOpening } from '@/notifications/kinds'
import { OnHold } from './OnHold'
import { OwnBlock } from './OwnBlock'
import { PaymentList } from './PaymentList'
import { ToSettle } from './ToSettle'
import { useAllPayments, useBalances } from './useBalances'
import { usePayments } from './usePayments'
import { usePeople } from './usePeople'

/** What is left to pay in a group, and what was paid. */
export function BalancesPage() {
  const { id = '' } = useParams()
  const { you, shapes } = usePeople(id)
  const balances = useBalances(id)
  // For the parts below. Asked for here, they don't wait for the balances.
  useAllPayments(id)
  usePayments(id)
  useReadByOpening(id, 'balances', Boolean(balances.data && you))

  if (balances.isLoadingError) {
    return (
      <ErrorState
        isInside
        error={balances.error}
        what="the balances"
        onRetry={() => void balances.refetch()}
      />
    )
  }
  if (!balances.data || !you) {
    return <Loading label="Loading the balances…" />
  }
  const { totalOwed, totalOwing, currency, simplified, onHold } = balances.data
  return (
    <>
      <h2 className="sr-only">Balances</h2>
      <section aria-label="Your balance" className="flex md:min-h-55">
        <OwnBlock
          groupId={id}
          total={totalOwed - totalOwing}
          currency={currency}
          shape={shapes.get(you)}
          to={`/groups/${id}/balances/worked-out`}
        />
      </section>
      <div
        key={id}
        className="grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-10 px-5 pt-7.5 pb-12 md:px-10 @5xl/page:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
      >
        <div className="flex min-w-0 flex-col gap-10">
          <ToSettle groupId={id} plan={simplified} currency={currency} />
          <OnHold groupId={id} expenses={onHold} currency={currency} />
        </div>
        <PaymentList groupId={id} />
      </div>
    </>
  )
}
