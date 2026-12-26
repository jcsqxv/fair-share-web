import {
  CheckIcon,
  ClockIcon,
  PauseIcon,
  TriangleAlertIcon,
  XIcon,
  type LucideIcon,
} from 'lucide-react'
import { cn } from 'cn'

import type { components } from '@/api/schema'

type Schemas = components['schemas']

export type Status =
  | Schemas['SettlementDTO']['status']
  | Schemas['RecurringExpenseDTO']['status']
  | Schemas['JoinRequestDTO']['status']

const good = 'bg-owed-soft text-owed'
const bad = 'bg-destructive-soft text-destructive'
const quiet = 'bg-muted text-muted-foreground'

const looks: Record<
  Status,
  { label: string; icon: LucideIcon; className: string }
> = {
  PENDING: {
    label: 'Pending',
    icon: ClockIcon,
    className: 'border-dashed border-input',
  },
  CONFIRMED: { label: 'Confirmed', icon: CheckIcon, className: good },
  APPROVED: { label: 'Approved', icon: CheckIcon, className: good },
  ACTIVE: { label: 'Active', icon: CheckIcon, className: good },
  DISPUTED: { label: 'Disputed', icon: TriangleAlertIcon, className: bad },
  REJECTED: { label: 'Rejected', icon: XIcon, className: bad },
  PAUSED: {
    label: 'Paused',
    icon: PauseIcon,
    className: 'bg-owe-soft text-owe',
  },
  CANCELLED: { label: 'Cancelled', icon: XIcon, className: quiet },
  ENDED: { label: 'Ended', icon: XIcon, className: quiet },
}

/** Always an icon and a word, so colour is never the only signal. */
export function StatusTag({ status }: { status: Status }) {
  const { label, icon: Icon, className } = looks[status]
  return (
    <span
      data-slot="status-tag"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-0.5 text-[0.8125rem] font-semibold whitespace-nowrap',
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {label}
    </span>
  )
}
