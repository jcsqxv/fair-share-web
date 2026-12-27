import {
  ArchiveIcon,
  BanknoteIcon,
  ReceiptTextIcon,
  RepeatIcon,
  ScaleIcon,
  UsersIcon,
} from 'lucide-react'

import { toneOf } from './kinds'
import type { Notification } from './useNotifications'

/** For what it is about, as the API doesn't say who it is about. */
export function KindIcon({ notification }: { notification: Notification }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-11 shrink-0 items-center justify-center text-on-icon [&>svg]:size-6 ${toneOf(notification)}`}
    >
      <Art notification={notification} />
    </span>
  )
}

function Art({ notification }: { notification: Notification }) {
  const { type, resourceType } = notification
  if (type === 'BALANCE_REMINDER') return <ScaleIcon />
  if (type === 'MEMBER_LEFT') return <UsersIcon />
  switch (resourceType) {
    case 'EXPENSE':
      return <ReceiptTextIcon />
    case 'SETTLEMENT':
      return <BanknoteIcon />
    case 'RECURRING_EXPENSE':
      return <RepeatIcon />
    case 'MEMBER':
    case 'JOIN_REQUEST':
      return <UsersIcon />
    default:
      return <ArchiveIcon />
  }
}
