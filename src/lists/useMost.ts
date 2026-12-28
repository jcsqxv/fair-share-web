import { useState } from 'react'

/** How many rows to show, which starts again when `what` they are changes. */
export function useMost(first: number, what: string) {
  const [state, setState] = useState({ most: first, what })
  if (state.what !== what) setState({ most: first, what })
  const most = state.what === what ? state.most : first
  return [most, (next: number) => setState({ most: next, what })] as const
}
