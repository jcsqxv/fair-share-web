import { useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { useAccount } from '@/account/useAccount'
import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'

type Account = components['schemas']['UserDetailDTO']

/** The API keeps these names with the account, so never rename one. */
export type SeenName =
  | 'tour'
  | 'hint-recurring'
  | 'hint-photos'
  | 'hint-worked-out'
  | 'hint-approve-people'
  | 'hint-sidebar'

// This tab's own list, for when the API couldn't save one.
const keyOf = (accountId: string) => `seen:${accountId}`
const seenHere = (accountId: string): string[] =>
  JSON.parse(sessionStorage.getItem(keyOf(accountId)) ?? '[]') as string[]

function seenBy(account: Account | undefined): ReadonlySet<string> | undefined {
  // An older API leaves it out. Everything would then show again and again.
  const saved: string[] | undefined = account?.seen
  return account && saved && new Set([...saved, ...seenHere(account.id)])
}

/** What the person has seen of the tour and the hints. */
export function useSeen() {
  const account = useAccount()
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: (name: SeenName) =>
      unwrap(
        api.PUT('/api/v1/account/seen/{name}', { params: { path: { name } } }),
      ),
  })
  return {
    /** Missing until it's known, and then nothing should show. */
    seen: seenBy(account.data),
    isPending: account.isPending,
    /** Counts at once, and in this tab even if saving fails. */
    see: (name: SeenName) => {
      const now = queryClient.getQueryData<Account>(['account'])
      const seen = seenBy(now)
      if (!now || !seen || seen.has(name)) return
      sessionStorage.setItem(
        keyOf(now.id),
        JSON.stringify([...seenHere(now.id), name]),
      )
      queryClient.setQueryData<Account>(['account'], {
        ...now,
        seen: [...now.seen, name],
      })
      save.mutate(name)
    },
  }
}

/** For the page that something is about: whoever opens it needs no hint. */
export function useSeeing(name: SeenName) {
  const { seen, see } = useSeen()
  const isNew = seen !== undefined && !seen.has(name)
  useEffect(() => {
    if (isNew) see(name)
  })
}
