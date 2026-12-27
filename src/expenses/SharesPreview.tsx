import type { CSSProperties } from 'react'

import type { Shape } from '@/account/shapes'
import { ShapeArt } from '@/components/ShapeArt'
import { formatAmount } from '@/money/money'
import type { Draft, Person, Sums } from './draft'

type SharesPreviewProps = {
  draft: Draft
  people: readonly Person[]
  sums: Sums
  shapes: ReadonlyMap<string, Shape>
}

const MOST_BLOCKS = 4

/** Everyone's share as a block. Hidden, as the form below says the same. */
export function SharesPreview({
  draft,
  people,
  sums: { total, paid, shares, problem },
  shapes,
}: SharesPreviewProps) {
  const money = (amount: number) => formatAmount(amount, draft.currency)
  const on = people.filter(({ userId }) => shares.get(userId))
  const shown = on.length > 0 ? on : people

  // With many people, only the person's own share gets a block to itself.
  const [own, others] =
    shown.length > MOST_BLOCKS
      ? [
          shown.filter(({ isYou }) => isYou),
          shown.filter(({ isYou }) => !isYou),
        ]
      : [shown, []]
  const theirs = others.reduce(
    (sum, { userId }) => sum + (shares.get(userId) ?? 0),
    0,
  )
  const gap = problem?.part === 'shares' ? problem.gap : 0

  const role = ({ userId, isYou }: Person) => {
    if (!total) return ''
    if (draft.paidBy === 'own') {
      return isYou ? 'You pay your own' : 'Pays their own'
    }
    const amount = paid.get(userId)
    return amount ? `Paid ${money(amount)}` : 'Paid nothing'
  }

  const count = own.length + Number(others.length > 0) + Number(gap !== 0)
  return (
    <div
      aria-hidden="true"
      style={{ '--most': `calc(${100 / count}% - 0.25rem)` } as CSSProperties}
      className="flex gap-1"
    >
      {own.map((person) => {
        const { userId, isYou } = person
        const share = shares.get(userId) ?? 0
        return (
          <Block
            key={userId}
            className={isYou ? 'block-you' : 'block-other'}
            size={share}
            title={person.short}
            detail={role(person)}
            amount={money(share)}
            shape={shapes.get(userId)}
            shapeClassName={isYou ? 'fill-you-shape' : 'fill-other-shape'}
          />
        )
      })}
      {others.length > 0 && (
        <Block
          className="block-other"
          size={theirs}
          title={
            own.length > 0
              ? `${others.length} others`
              : `${others.length} people`
          }
          amount={money(theirs)}
        />
      )}
      {gap !== 0 && (
        <Block
          className="block-problem"
          size={Math.max(Math.abs(gap), total * 0.12)}
          title={gap > 0 ? 'Left' : 'Too much'}
          detail={gap > 0 ? 'to assign' : 'in the split'}
          amount={money(Math.abs(gap))}
        />
      )}
    </div>
  )
}

type BlockProps = {
  className: string
  /** How wide it is, next to the others. */
  size: number
  title: string
  detail?: string
  amount: string
  shape?: Shape | undefined
  shapeClassName?: string
}

function Block({
  className,
  size,
  title,
  detail,
  amount,
  shape,
  shapeClassName = '',
}: BlockProps) {
  return (
    <div
      style={{
        flexGrow: Math.max(size, 1),
        // Room for the amount in small type, as far as an even row allows.
        minWidth: `min(var(--most), ${0.55 * amount.length + 2}rem)`,
      }}
      className={`relative flex min-h-33 basis-0 flex-col justify-between gap-3 overflow-hidden py-3 pr-2 pl-2.5 first:pl-5 md:min-h-50 md:py-4.5 md:pl-5 md:first:pl-10 ${className}`}
    >
      {shape && (
        <ShapeArt
          shape={shape}
          className={`absolute right-0 bottom-0 h-[78%] max-w-full ${shapeClassName}`}
        />
      )}
      <span className="relative leading-tight font-bold md:text-[1.1875rem]">
        <span className="line-clamp-2 wrap-anywhere">{title}</span>
        {detail && (
          <span className="block text-[0.9375rem] font-medium md:text-base">
            {detail}
          </span>
        )}
      </span>
      <span className="@container relative">
        <span
          style={{ '--width': 0.66 * amount.length } as CSSProperties}
          className="block text-[max(0.8125rem,min(1.875rem,calc(100cqi/var(--width))))] leading-none font-black tracking-tight whitespace-nowrap md:text-[max(0.9375rem,min(2.875rem,calc(100cqi/var(--width))))]"
        >
          {amount}
        </span>
      </span>
    </div>
  )
}
