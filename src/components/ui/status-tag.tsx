import type { ComponentProps } from 'react'
import { cn } from 'cn'

import type { components } from '@/api/schema'

type Schemas = components['schemas']

export type Status =
  | Schemas['SettlementDTO']['status']
  | Schemas['RecurringExpenseDTO']['status']
  | Schemas['JoinRequestDTO']['status']

const settled = 'bg-settled'
const over = 'inset-ring-2 inset-ring-foreground'

const looks: Record<Status, { label: string; className: string }> = {
  PENDING: { label: 'Pending', className: 'block-waiting' },
  PAUSED: { label: 'Paused', className: 'block-waiting' },
  DISPUTED: { label: 'Disputed', className: 'block-problem pl-5' },
  CONFIRMED: { label: 'Confirmed', className: settled },
  APPROVED: { label: 'Approved', className: settled },
  ACTIVE: { label: 'Active', className: settled },
  REJECTED: { label: 'Rejected', className: over },
  CANCELLED: { label: 'Cancelled', className: over },
  ENDED: { label: 'Ended', className: over },
}

/** Always says the status in words, so colour is never the only signal. */
export function StatusTag({ status }: { status: Status }) {
  const { label, className } = looks[status]
  return <Tag className={className}>{label}</Tag>
}

/** The same shape for a word that isn't a status from the API. */
export function Tag({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="tag"
      className={cn(
        'inline-flex min-h-7.5 items-center px-3 text-[0.9375rem] font-bold whitespace-nowrap',
        className,
      )}
      {...props}
    />
  )
}
