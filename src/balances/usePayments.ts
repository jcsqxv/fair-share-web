import { useAccount } from '@/account/useAccount'
import { useMembers } from '@/groups/useMembers'
import { peopleOptions } from '@/lists/peopleOptions'
import { useChoices } from '@/lists/useChoices'
import { usePaymentList } from './useBalances'

/** What came of a payment, in a list. */
export const states = {
  PENDING: { label: 'Waiting', tone: 'waiting' },
  DISPUTED: { label: 'Didn’t arrive', tone: 'problem' },
  CONFIRMED: { label: 'Confirmed', tone: undefined },
  CANCELLED: { label: 'Cancelled', tone: 'quiet' },
} as const

const showFilter = {
  name: 'show',
  label: 'Show',
  options: [
    { value: '', label: 'All' },
    ...Object.entries(states).map(([value, { label }]) => ({ value, label })),
  ],
}

const orderFilter = {
  name: 'sort',
  label: 'Order',
  options: [
    { value: '', label: 'Newest' },
    { value: 'oldest', label: 'Oldest' },
    { value: 'largest', label: 'Largest' },
  ],
}

/** The payments of a group, by what the address filters them with. */
export function usePayments(groupId: string) {
  const you = useAccount().data?.id
  const { members, shapes } = useMembers(groupId)
  const { query, values, tools } = useChoices([
    showFilter,
    {
      name: 'person',
      label: 'Person',
      options: peopleOptions(members.data ?? [], shapes, you),
      isLoading: members.isPending,
    },
    orderFilter,
  ])
  const list = usePaymentList(groupId, {
    query,
    status: values.show ?? '',
    userId: values.person ?? '',
    sort: values.sort ?? '',
  })
  return { query, tools, list }
}
