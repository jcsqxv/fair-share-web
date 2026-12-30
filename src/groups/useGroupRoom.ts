import { useAccount } from '@/account/useAccount'
import { room } from './room'
import { useGroups } from './useGroups'

/**
 * Room for one more group. Archived ones don't count. Undefined without a
 * limit, and until the answers arrive.
 */
export function useGroupRoom() {
  const limit = useAccount().data?.groupLimit
  const groups = useGroups().data
  if (!groups) return undefined
  return room(
    groups.filter(({ status }) => status !== 'ARCHIVED').length,
    limit,
  )
}
