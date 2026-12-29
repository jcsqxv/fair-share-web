import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { WAITING } from './keycloakPage'
import { renew, userManager } from './session'

/**
 * Renews the token and loads the account again while a new email may be on its
 * way. The link that confirms it can be opened in another tab or on a phone, so
 * this looks again whenever the person comes back to this tab.
 */
export function useNewEmail() {
  const queryClient = useQueryClient()
  // Those from before asking for a new one, for as long as this page is open.
  const [known] = useState(() => userManager.getUser())
  useEffect(() => {
    const look = async () => {
      if (document.visibilityState === 'hidden') return
      if (!sessionStorage.getItem(WAITING)) return
      const [before, now] = [await known, await renew().catch(() => null)]
      if (!now) return
      if (now.profile.email !== before?.profile.email)
        sessionStorage.removeItem(WAITING)
      await queryClient.invalidateQueries({
        queryKey: ['account'],
        exact: true,
      })
    }
    void look()
    const events = ['visibilitychange', 'pageshow'] as const
    for (const event of events) window.addEventListener(event, look)
    return () => {
      for (const event of events) window.removeEventListener(event, look)
    }
  }, [known, queryClient])
}
