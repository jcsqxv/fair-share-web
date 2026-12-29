import { Fragment, useSyncExternalStore, type ReactNode } from 'react'
import { Outlet } from 'react-router'

import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { decimalsVersion, onDecimalsChange } from './decimals'
import { useCurrencies } from './useCurrencies'

/**
 * Holds back what has amounts until it's known how to count them: the
 * children, or without any, the pages of the route.
 */
export function RequireCurrencies({
  children,
  isInside = children !== undefined,
}: {
  children?: ReactNode
  /** Where there is more to see than what it holds back. */
  isInside?: boolean
}) {
  const version = useSyncExternalStore(onDecimalsChange, decimalsVersion)
  // Also asks when there's a saved copy, which may be out of date.
  const { error, isLoadingError, refetch } = useCurrencies()

  // A change starts the page again, or it would keep its old amounts.
  if (version > 0) {
    return <Fragment key={version}>{children ?? <Outlet />}</Fragment>
  }
  if (isLoadingError) {
    return (
      <ErrorState
        isInside={isInside}
        error={error}
        what="the currencies"
        onRetry={() => void refetch()}
      />
    )
  }
  return <Loading label="Loading the currencies…" />
}
