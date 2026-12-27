import type { Notification } from './useNotifications'

/** Coloured by what it means, like everywhere else. */
export function toneOf({ type }: Notification) {
  switch (type) {
    case 'SETTLEMENT_DISPUTED':
      return 'bg-problem-icon'
    case 'SETTLEMENT_INITIATED':
    case 'JOIN_REQUESTED':
    case 'RECURRING_EXPENSE_PAUSED':
      return 'bg-waiting-icon'
    default:
      return 'bg-other-icon'
  }
}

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
  switch (resourceId ? resourceType : undefined) {
    case 'EXPENSE':
      return { to: `${group}/expenses/${resourceId}`, label: 'Open expense' }
    case 'SETTLEMENT':
      return { to: `${group}/settlements/${resourceId}`, label: 'Open payment' }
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
