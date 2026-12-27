import { Link } from 'react-router'

import type { components } from '@/api/schema'
import { formatDay } from '@/app/dates'
import { LogoMark } from '@/components/Logo'
import { Tag } from '@/components/ui/status-tag'
import { BlockAmount } from '@/money/BlockAmount'
import { formatMoney } from '@/money/money'

type Group = components['schemas']['GroupSummaryDTO']

const direction = (balance: number) =>
  balance > 0 ? 'You are owed' : 'You owe'

const members = ({ activeMembers }: Group) =>
  `${activeMembers} ${activeMembers === 1 ? 'member' : 'members'}`

type GroupTileProps = {
  group: Group
  /** Balances of the other groups on the page, in the same currency. */
  beside: readonly number[]
}

/** Violet when others owe the person, teal when the person owes others. */
export function GroupTile({ group, beside }: GroupTileProps) {
  const { yourBalance, currency } = group
  const active = `${members(group)}, active ${formatDay(group.lastActivityAt)}`

  if (yourBalance === 0) {
    return (
      <Link
        to={`/groups/${group.id}`}
        className="group flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-settled px-5 py-4 -outline-offset-6 md:px-10 md:py-6"
      >
        <span className="min-w-0">
          <span className="block text-[1.375rem] leading-tight font-extrabold tracking-[-0.035em] wrap-anywhere group-hover:underline md:text-[1.75rem]">
            {group.name}
          </span>
          <span className="block font-medium">{active}</span>
        </span>
        <span className="flex items-center gap-3 text-lg font-extrabold tracking-tight md:text-2xl">
          <LogoMark className="size-7" />
          You’re square
        </span>
      </Link>
    )
  }

  const owed = yourBalance > 0
  return (
    <Link
      to={`/groups/${group.id}`}
      className={`group relative flex h-full min-h-44 flex-col justify-between gap-4 overflow-hidden px-5 pt-4 pb-4.5 -outline-offset-6 md:min-h-77.5 md:px-10 md:pt-6.5 md:pb-7 ${owed ? 'block-you' : 'block-other'}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        className={`absolute right-0 bottom-0 h-[62%] ${owed ? 'fill-you-shape' : 'fill-other-shape'}`}
      >
        <path
          d={
            owed
              ? 'M0 100A100 100 0 0 1 100 0V100Z'
              : 'M0 0H100V100H79.79A79.79 79.79 0 0 0 0 20.21Z'
          }
        />
      </svg>
      <span className="relative">
        <span className="block text-[1.5625rem] leading-[1.1] font-extrabold tracking-[-0.035em] wrap-anywhere group-hover:underline md:text-[2.125rem]">
          {group.name}
        </span>
        <span className="block font-medium">{active}</span>
      </span>
      <span className="relative">
        <span className="mb-2 block text-[1.0625rem] font-semibold">
          {direction(yourBalance)}
        </span>
        <BlockAmount
          minorUnits={Math.abs(yourBalance)}
          currency={currency}
          beside={beside}
        />
      </span>
    </Link>
  )
}

/** One line in the list of archived groups. */
export function ArchivedGroup({ group }: { group: Group }) {
  const { yourBalance, currency } = group
  return (
    <Link
      to={`/groups/${group.id}`}
      className="group flex flex-wrap items-center justify-between gap-x-4.5 gap-y-2.5 border-t py-4"
    >
      <span className="min-w-0">
        <span className="block text-xl leading-tight font-bold wrap-anywhere group-hover:underline">
          {group.name}
        </span>
        <span className="mt-1 block text-muted-foreground">
          {members(group)}, read only
        </span>
      </span>
      {yourBalance === 0 ? (
        <Tag className="bg-settled">You’re square</Tag>
      ) : (
        <span className="font-bold">
          {direction(yourBalance)}{' '}
          {formatMoney(Math.abs(yourBalance), currency)}
        </span>
      )}
    </Link>
  )
}
