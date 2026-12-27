import { useQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'

export const toDoKey = ['account', 'to-do']

/** What waits for the person in their groups. What went wrong comes first. */
export function useToDo() {
  return useQuery({
    queryKey: toDoKey,
    queryFn: () => unwrap(api.GET('/api/v1/account/to-do')),
    select: (all) =>
      all.toSorted(
        (a, b) =>
          Number(b.type === 'SETTLEMENT_DISPUTED') -
          Number(a.type === 'SETTLEMENT_DISPUTED'),
      ),
  })
}
