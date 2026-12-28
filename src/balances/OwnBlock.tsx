import { ViewTransition } from 'react'
import { Link } from 'react-router'

import type { Shape } from '@/account/shapes'
import { ShapeArt } from '@/components/ShapeArt'
import { decimalsOf } from '@/money/decimals'
import { BlockAmount } from '@/money/BlockAmount'
import { formatBalance } from '@/money/money'
import { art, block, groupBlock, ownSize, pressed } from './blocks'
import { useCounted } from './useCounted'

type OwnBlockProps = {
  groupId: string
  /** Above 0 when the person is owed, below 0 when they owe. */
  total: number
  currency: string
  /** The other balances shown next to it. */
  beside?: readonly number[]
  shape: Shape | undefined
  to: string
}

/** Where the person stands in all. */
export function OwnBlock({
  groupId,
  total,
  currency,
  beside = [],
  shape,
  to,
}: OwnBlockProps) {
  const amount = Math.abs(total)
  const isWhole = !formatBalance(amount, currency, beside).includes('.')
  const counted = useCounted(
    groupId,
    total,
    isWhole ? 10 ** (decimalsOf(currency) ?? 0) : 1,
  )
  const content = (
    <>
      {shape && (
        <ShapeArt
          shape={shape}
          className={`${art} ${total > 0 ? 'fill-you-shape' : total < 0 ? 'fill-other-shape' : 'fill-settled-shape'}`}
        />
      )}
      <span className="relative text-[min(1.1875rem,8.5vw)] font-medium">
        {total > 0 ? 'You are owed' : total < 0 ? 'You owe' : 'You’re square'}
      </span>{' '}
      <span className="relative">
        <BlockAmount
          minorUnits={amount}
          shown={counted}
          currency={currency}
          beside={beside}
          size="own"
        />
      </span>
    </>
  )
  const look = `${block} ${ownSize} max-md:pl-5 md:pl-10`
  // Nothing to look into, so nothing to press.
  return (
    <ViewTransition {...groupBlock(groupId)}>
      {total === 0 ? (
        <div className={`${look} bg-settled`}>{content}</div>
      ) : (
        <Link
          to={to}
          className={`${look} ${pressed} ${total > 0 ? 'block-you' : 'block-other'}`}
        >
          {content}
        </Link>
      )}
    </ViewTransition>
  )
}
