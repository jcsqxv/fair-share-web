import { useSearchParams } from 'react-router'

import { useMembers } from '@/groups/useMembers'
import { readFilters, writeFilters, type Filters } from './filters'

/** The filters of a group's expenses, which the address keeps. */
export function useFilters(groupId: string) {
  const [address, setAddress] = useSearchParams()
  const { members } = useMembers(groupId)

  const filters = readFilters(address)
  // Nothing could show who it is, so it would hide expenses unexplained.
  if (members.data?.every(({ userId }) => userId !== filters.payer)) {
    delete filters.payer
  }

  const replace = (next: Filters) =>
    setAddress(writeFilters(next), {
      // "Back" leaves the page, instead of undoing one filter at a time.
      replace: true,
      preventScrollReset: true,
    })

  const change = (changes: Partial<Filters>) =>
    replace({ ...filters, ...changes })

  return { filters, change, replace }
}
