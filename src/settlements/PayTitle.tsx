import { useParams, useSearchParams } from 'react-router'

import { payTitle } from './payTitleText'
import { usePayee } from './usePayee'

/** What the bar above the form says. */
export function PayTitle() {
  const { id = '' } = useParams()
  const [search] = useSearchParams()
  const { to, open } = usePayee(id, search.get('to') ?? '')
  return payTitle(to?.name, open?.status === 'DISPUTED')
}
