import { Navigate, useLocation } from 'react-router'

import { Opening } from './Opening'

/** Seen for a moment: main.tsx moves on to where the person was going. */
export function Callback() {
  // Not the browser's address, which moves on before this page has gone.
  const isAnswer = new URLSearchParams(useLocation().search).has('state')
  // Someone who opened this address by hand is going nowhere.
  return isAnswer ? <Opening /> : <Navigate to="/" replace />
}
