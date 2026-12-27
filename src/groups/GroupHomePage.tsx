import { useParams } from 'react-router'

import { GroupStanding } from '@/balances/GroupStanding'
import { WhatYouOwe } from '@/balances/WhatYouOwe'
import { ColourKey } from '@/components/ColourKey'
import { ExpenseList } from '@/expenses/ExpenseList'

/** A group's first tab: where the person stands, then what was spent. */
export function GroupHomePage() {
  const { id = '' } = useParams()
  return (
    <>
      <GroupStanding groupId={id} />
      <ColourKey />
      <WhatYouOwe groupId={id} />
      <ExpenseList key={id} groupId={id} />
    </>
  )
}
