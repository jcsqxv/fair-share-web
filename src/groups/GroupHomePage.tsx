import { useParams } from 'react-router'

import { GroupStanding } from '@/balances/GroupStanding'
import { ExpenseList } from '@/expenses/ExpenseList'
import { PhotoNotice } from '@/expenses/PhotoNotice'
import { useUnsentPhotos } from '@/expenses/usePhotos'

/** A group's first tab: where the person stands, then what was spent. */
export function GroupHomePage() {
  const { id = '' } = useParams()
  const unsent = useUnsentPhotos(id)
  return (
    <>
      {unsent.map((expenseId) => (
        <PhotoNotice key={expenseId} expenseId={expenseId} withExpense />
      ))}
      <GroupStanding groupId={id} />
      <ExpenseList key={id} groupId={id} />
    </>
  )
}
