import {
  ArchiveIcon,
  BanknoteIcon,
  ReceiptTextIcon,
  RepeatIcon,
  ScaleIcon,
  UsersIcon,
} from 'lucide-react'

import { shapeOf } from '@/account/shapes'
import { Avatar } from '@/components/ui/avatar'
import { toneOf } from './kinds'
import type { Notification } from './useNotifications'

const blocks = {
  problem: 'bg-problem-icon',
  waiting: 'bg-waiting-icon',
  other: 'bg-other-icon',
}

/** The shape of who it is about, or else an icon for what it is about. */
export function KindIcon({ notification }: { notification: Notification }) {
  const { actor } = notification
  const tone = toneOf(notification)
  if (actor) {
    return <Avatar shape={shapeOf(actor.id)} tone={tone} className="size-11" />
  }
  return (
    <span
      aria-hidden="true"
      className={`flex size-11 shrink-0 items-center justify-center text-on-icon [&>svg]:size-6 ${blocks[tone]}`}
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
