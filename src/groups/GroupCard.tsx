import { Link } from 'react-router'

import type { components } from '@/api/schema'
import { formatDay } from '@/app/dates'
import { formatMoney } from '@/money/money'

type Group = components['schemas']['GroupSummaryDTO']

export function GroupCard({ group }: { group: Group }) {
  const { activeMembers: members, status, yourBalance, currency } = group
  return (
    <Link
      to={`/groups/${group.id}`}
      className="flex flex-wrap items-center gap-x-5 gap-y-2.5 rounded-xl border bg-card px-4.5 py-4.5 outline-none hover:border-input focus-visible:ring-[3px] focus-visible:ring-ring sm:px-6 sm:py-5"
    >
      <span className="min-w-0 flex-[1_1_12rem]">
        <span className="block font-heading text-xl leading-tight font-semibold wrap-anywhere">
          {group.name}
        </span>
        <span className="mt-1 block text-muted-foreground">
          {members} {members === 1 ? 'member' : 'members'},{' '}
          {status === 'ARCHIVED'
            ? 'read only'
            : `active ${formatDay(group.lastActivityAt)}`}
        </span>
      </span>
      <span className="ml-auto text-right">
        <span className="block text-sm text-muted-foreground">
          {yourBalance === 0
            ? 'You’re settled up'
            : yourBalance > 0
              ? 'You are owed'
              : 'You owe'}
        </span>
        {yourBalance !== 0 && (
          <span
            className={`block text-2xl font-semibold whitespace-nowrap tabular-nums ${yourBalance > 0 ? 'text-owed' : 'text-owe'}`}
          >
            {/* The words above say which way it goes. */}
            {formatMoney(Math.abs(yourBalance), currency)}
          </span>
        )}
      </span>
    </Link>
  )
}
