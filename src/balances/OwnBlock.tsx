import { Link } from 'react-router'

import type { Shape } from '@/account/shapes'
import { ShapeArt } from '@/components/ShapeArt'
import { BlockAmount } from '@/money/BlockAmount'
import { art, block, ownSize, pressed } from './blocks'

type OwnBlockProps = {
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
  total,
  currency,
  beside = [],
  shape,
  to,
}: OwnBlockProps) {
  const content = (
    <>
      {shape && (
        <ShapeArt
          shape={shape}
          className={`${art} ${total > 0 ? 'fill-you-shape' : total < 0 ? 'fill-other-shape' : 'fill-settled-shape'}`}
        />
      )}
      <span className="relative text-[1.1875rem] font-medium">
        {total > 0 ? 'You are owed' : total < 0 ? 'You owe' : 'You’re square'}
      </span>{' '}
      <span className="relative">
        <BlockAmount
          minorUnits={Math.abs(total)}
          currency={currency}
          beside={beside}
          size="own"
        />
      </span>
    </>
  )
  const look = `${block} ${ownSize} max-md:pl-5 md:pl-10`
  // Nothing to look into, so nothing to press.
  if (total === 0) return <div className={`${look} bg-settled`}>{content}</div>
  return (
    <Link
      to={to}
      className={`${look} ${pressed} ${total > 0 ? 'block-you' : 'block-other'}`}
    >
      {content}
    </Link>
  )
}
