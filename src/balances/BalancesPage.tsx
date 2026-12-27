import { useParams } from 'react-router'

import { ColourKey } from '@/components/ColourKey'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { OwnBlock } from './OwnBlock'
import { PaymentList } from './PaymentList'
import { ToSettle } from './ToSettle'
import { useBalances } from './useBalances'
import { usePeople } from './usePeople'

/** What is left to pay in a group, and what was paid. */
export function BalancesPage() {
  const { id = '' } = useParams()
  const { you, shapes } = usePeople(id)
  const balances = useBalances(id)

  if (balances.isLoadingError) {
    return (
      <ErrorState
        error={balances.error}
        what="the balances"
        onRetry={() => void balances.refetch()}
      />
    )
  }
  if (!balances.data || !you) {
    return <Loading label="Loading the balances…" />
  }
  const { totalOwed, totalOwing, currency, simplified } = balances.data
  return (
    <>
      <h2 className="sr-only">Balances</h2>
      <section aria-label="Your balance" className="flex md:min-h-55">
        <OwnBlock
          total={totalOwed - totalOwing}
          currency={currency}
          shape={shapes.get(you)}
          to={`/groups/${id}/balances/worked-out`}
        />
      </section>
      <ColourKey />
      <div
        key={id}
        className="grid gap-x-14 gap-y-10 px-5 pt-7.5 pb-12 md:px-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
      >
        <ToSettle groupId={id} plan={simplified} currency={currency} />
        <PaymentList groupId={id} />
      </div>
    </>
  )
}
