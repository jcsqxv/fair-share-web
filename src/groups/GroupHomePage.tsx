import { useParams } from 'react-router'

import { GroupStanding } from '@/balances/GroupStanding'
import { ColourKey } from '@/components/ColourKey'

/** A group's first tab: where the person stands, then what was spent. */
export function GroupHomePage() {
  const { id = '' } = useParams()
  return (
    <>
      <GroupStanding groupId={id} />
      <ColourKey />
    </>
  )
}
