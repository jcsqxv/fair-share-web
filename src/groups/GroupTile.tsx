import { ViewTransition } from 'react'
import { Link } from 'react-router'

import type { components } from '@/api/schema'
import { art, groupBlock, pressed } from '@/balances/blocks'
import { EntryRow } from '@/components/EntryRow'
import { ShapeArt } from '@/components/ShapeArt'
import { BlockAmount } from '@/money/BlockAmount'
import { useHidden } from '@/money/hidden'
import { isLongAmount } from '@/money/isLongAmount'
import { groupAvatar, useGroupShapes } from './groupAvatar'
import { formatMoney, shownAmount, shownBalance } from '@/money/money'

type Group = components['schemas']['GroupSummaryDTO']

const direction = (balance: number) =>
  balance > 0 ? 'You are owed' : 'You owe'

/** The most characters that fit half of a phone. */
const HALF = 6

/** Groups with money to settle, coloured by which way it goes. */
export function GroupTiles({ groups }: { groups: readonly Group[] }) {
  const shapes = useGroupShapes()
  const tiles = groups.map((group) => {
    const beside = groups
      .filter(({ currency }) => currency === group.currency)
      .map(({ yourBalance }) => yourBalance)
    const amount = Math.abs(group.yourBalance)
    const text = shownBalance(amount, group.currency, beside)
    return { group, beside, amount, text, isWide: text.length > HALF }
  })
  // All as large as the longest allows. On a phone, a wide one has its own row.
  const alike = tiles.map(({ text }) => text)
  const alikeOnPhone = tiles.flatMap(({ text, isWide }) =>
    isWide ? [] : [text],
  )
  return (
    <ul
      className={`flex flex-wrap gap-1 md:grid ${tiles.length > 4 ? 'md:grid-cols-[repeat(auto-fit,minmax(max(23%,11rem),1fr))]' : 'md:grid-cols-[repeat(auto-fit,minmax(min(100%,14.375rem),1fr))]'}`}
    >
      {tiles.map(({ group, beside, amount, text, isWide }) => (
        <li
          key={group.id}
          className={`min-w-0 grow ${isWide ? 'basis-full' : 'basis-[max(50%-0.125rem,8.5rem)]'}`}
        >
          <ViewTransition {...groupBlock(group.id)}>
            <Link
              to={`/groups/${group.id}`}
              className={`relative flex h-full min-h-37.5 flex-col justify-between gap-3.5 overflow-hidden px-4 py-3.5 md:min-h-47.5 md:px-5 md:py-4.5 ${pressed} ${group.yourBalance > 0 ? 'block-you' : 'block-other'}`}
            >
              {shapes.has(group.id) && (
                <ShapeArt
                  shape={shapes.get(group.id)!}
                  className={`${art} ${group.yourBalance > 0 ? 'fill-you-shape' : 'fill-other-shape'}`}
                />
              )}
              <span className="relative text-[min(1.1875rem,8.5vw)] leading-[1.15] font-bold tracking-[-0.02em] wrap-anywhere md:text-[1.375rem]">
                {group.name}
              </span>{' '}
              <span className="relative">
                <span className="mb-2 block font-medium">
                  {direction(group.yourBalance)}
                </span>{' '}
                <BlockAmount
                  minorUnits={amount}
                  currency={group.currency}
                  beside={beside}
                  alike={alike}
                  alikeOnPhone={isWide ? [text] : alikeOnPhone}
                  size="tile"
                  isCurrencyBold
                />
              </span>
            </Link>
          </ViewTransition>
        </li>
      ))}
    </ul>
  )
}

/** Any other group, on one line. */
export function GroupRow({ group }: { group: Group }) {
  useHidden()
  const { yourBalance, currency, activeMembers } = group
  const shapes = useGroupShapes()
  const isArchived = group.status === 'ARCHIVED'
  const amount = Math.abs(yourBalance)
  return (
    <EntryRow
      to={`/groups/${group.id}`}
      avatar={groupAvatar(group, shapes)}
      title={group.name}
      detail={
        isArchived
          ? 'Archived, read only'
          : `${activeMembers} ${activeMembers === 1 ? 'member' : 'members'}`
      }
      amount={
        yourBalance === 0 ? 'You’re square' : formatMoney(amount, currency)
      }
      isLong={yourBalance !== 0 && isLongAmount(shownAmount(amount, currency))}
    >
      {yourBalance !== 0 && (
        <span className="block text-muted-foreground">
          {direction(yourBalance)}
        </span>
      )}
    </EntryRow>
  )
}
