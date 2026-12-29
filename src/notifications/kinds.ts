import { focusManager, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useSyncExternalStore } from 'react'

import { COMMENTS } from '@/comments/place'
import { markSeen, useLoadedCount, type Notification } from './useNotifications'

/** Coloured by what it means, like everywhere else. */
export function toneOf({ type }: Notification) {
  switch (type) {
    case 'SETTLEMENT_DISPUTED':
      return 'problem'
    case 'SETTLEMENT_INITIATED':
    case 'SETTLEMENT_PROOF_SENT':
    case 'JOIN_REQUESTED':
    case 'RECURRING_EXPENSE_PAUSED':
    case 'EXPENSE_OBJECTED':
    case 'EXPENSE_OBJECTION_ANSWERED':
    case 'EXPENSE_OBJECTION_INSISTED':
      return 'waiting'
    default:
      return 'other'
  }
}

/** Whether it brings someone's own words, or how their objection ended. */
export const bringsWords = ({ type }: Notification) =>
  type === 'COMMENT_ADDED' ||
  type === 'EXPENSE_OBJECTED' ||
  type === 'EXPENSE_OBJECTION_ANSWERED' ||
  type === 'EXPENSE_OBJECTION_INSISTED' ||
  type === 'EXPENSE_OBJECTION_ENDED'

type Target = { to: string; label: string }

/** The page it is about, or its group when it has none. */
export function targetOf(notification: Notification): Target | undefined {
  const { type, groupId, resourceType, resourceId } = notification
  if (!groupId) return undefined
  const group = `/groups/${groupId}`
  if (type === 'BALANCE_REMINDER') {
    return { to: `${group}/balances`, label: 'See balances' }
  }
  if (type === 'MEMBER_LEFT')
    return { to: `${group}/people`, label: 'See people' }
  const part = type === 'COMMENT_ADDED' ? `#${COMMENTS}` : ''
  switch (resourceId ? resourceType : undefined) {
    case 'EXPENSE':
      return {
        to: `${group}/expenses/${resourceId}${part}`,
        label: 'Open expense',
      }
    case 'SETTLEMENT':
      return {
        to: `${group}/settlements/${resourceId}${part}`,
        label: 'Open payment',
      }
    case 'RECURRING_EXPENSE':
      return {
        to: `${group}/recurring-expenses/${resourceId}`,
        label: 'Open recurring expense',
      }
    case 'JOIN_REQUEST':
    case 'MEMBER':
      return { to: `${group}/people`, label: 'See people' }
    default:
      return { to: group, label: 'Open group' }
  }
}

/** The kinds that lead to a page which isn't about one thing. */
const kindsAt = {
  balances: ['BALANCE_REMINDER'],
  people: ['MEMBER_JOINED', 'MEMBER_LEFT', 'JOIN_REQUESTED'],
  group: ['GROUP_ARCHIVED', 'GROUP_REACTIVATED'],
} satisfies Record<string, Notification['type'][]>

/**
 * Marks what leads to a page as read once it's opened, however the person got
 * there. `page` is the id of the expense or payment shown, or a page's name. It
 * asks again only when the number of unread ones goes up, so it can't loop.
 */
export function useReadByOpening(
  groupId: string,
  page: keyof typeof kindsAt | { resourceId: string },
  isLoaded: boolean,
) {
  const queryClient = useQueryClient()
  const count = useLoadedCount()
  const isVisible = useSyncExternalStore(focusManager.subscribe, () =>
    focusManager.isFocused(),
  )
  const resourceId = typeof page === 'string' ? undefined : page.resourceId
  const name = typeof page === 'string' ? page : undefined
  // The number when this opening was last looked at.
  const seen = useRef({ at: '', count: 0 })
  useEffect(() => {
    if (!isLoaded || !isVisible || count === undefined) return
    const at = `${groupId}/${resourceId ?? name}`
    const before = seen.current.at === at ? seen.current.count : 0
    seen.current = { at, count }
    if (count <= before) return
    markSeen(queryClient, {
      groupId,
      ...(name ? { type: kindsAt[name] } : { resourceId }),
    })
  }, [queryClient, groupId, resourceId, name, isLoaded, isVisible, count])
}
