import type { CSSProperties } from 'react'

import type { Shape } from '@/account/shapes'
import { ShapeArt } from '@/components/ShapeArt'

type ShareBlock = {
  key: string
  className: string
  /** How wide it is, next to the others. */
  size: number
  title: string
  detail?: string
  amount: string
  shape?: Shape | undefined
  shapeClassName?: string
}

/** How many people get a block each, before the others share one. */
export const MOST_BLOCKS = 4

/** Shares beside each other, each as wide as its amount as far as that fits. */
export function ShareBlocks({ blocks }: { blocks: readonly ShareBlock[] }) {
  return (
    <ul
      style={
        { '--most': `calc(${100 / blocks.length}% - 0.25rem)` } as CSSProperties
      }
      className="flex gap-1"
    >
      {blocks.map(({ key, ...block }) => (
        <Block key={key} {...block} />
      ))}
    </ul>
  )
}

function Block({
  className,
  size,
  title,
  detail,
  amount,
  shape,
  shapeClassName = '',
}: Omit<ShareBlock, 'key'>) {
  return (
    <li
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
    </li>
  )
}
