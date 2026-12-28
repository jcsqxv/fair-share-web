import { useState } from 'react'

import { useAccount } from '@/account/useAccount'
import { useGroup } from '@/groups/useGroup'
import { useGroups } from '@/groups/useGroups'
import { useJoinRequests } from '@/invites/useJoinRequests'
import { useHint } from './useHint'
import { useSeen, type SeenName } from './useSeen'

/**
 * Whether Home opens the tour, for someone new without a group. Undefined until
 * that is known, and then it stays: losing the last group doesn't open it.
 */
export function useOpensTour(): boolean | undefined {
  const { seen, isPending } = useSeen()
  const groups = useGroups()
  const requests = useJoinRequests()
  const [opens, setOpens] = useState<boolean>()
  if (
    opens === undefined &&
    !isPending &&
    !groups.isPending &&
    !requests.isPending
  ) {
    setOpens(
      seen !== undefined &&
        !seen.has('tour') &&
        groups.data?.length === 0 &&
        // Someone who came with a link gets a line in the group instead.
        requests.data?.some(({ status }) => status === 'PENDING') === false,
    )
  }
  return opens
}

/** Whether to offer the tour in a group that someone else made. */
export function useOffersTour(groupId: string): boolean {
  const { seen } = useSeen()
  const you = useAccount().data?.id
  const group = useGroup(groupId).group.data
  return (
    seen !== undefined &&
    !seen.has('tour') &&
    group !== undefined &&
    group.createdBy.id !== you
  )
}

/** Whether to show a hint on a group's tab, where the tour's own line goes first. */
export function useGroupHint(groupId: string, name: SeenName, isOn = true) {
  const offersTour = useOffersTour(groupId)
  return useHint(isOn && !offersTour ? [name] : []) !== undefined
}
