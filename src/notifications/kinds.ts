import { COMMENTS } from '@/comments/place'
import type { Notification } from './useNotifications'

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
