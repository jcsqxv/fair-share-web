import { useSyncExternalStore } from 'react'
import { Outlet } from 'react-router'

import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { decimalsVersion, onDecimalsChange } from './decimals'
import { useCurrencies } from './useCurrencies'

/** Holds back pages with amounts until it's known how to count them. */
export function RequireCurrencies() {
  const version = useSyncExternalStore(onDecimalsChange, decimalsVersion)
  // Also asks when there's a saved copy, which may be out of date.
  const { error, isLoadingError, refetch } = useCurrencies()

  // A change starts the page again, or it would keep its old amounts.
  if (version > 0) return <Outlet key={version} />
  if (isLoadingError) {
    return (
      <ErrorState
        error={error}
        what="the currencies"
        onRetry={() => void refetch()}
      />
    )
  }
  return <Loading label="Loading the currencies…" />
}
