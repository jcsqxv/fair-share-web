import type { ReactNode } from 'react'
import { cn } from 'cn'

import { shapeNamed } from '@/account/shapes'
import { ShapeArt } from './ShapeArt'

const tones = {
  you: ['block-you', 'fill-you-shape'],
  other: ['block-other', 'fill-other-shape'],
  waiting: ['block-waiting', 'fill-waiting-shape'],
  settled: ['bg-settled', ''],
} as const

type BlockProps = {
  tone: keyof typeof tones
  shape?: string
  /** For a block with more or less room for it than usual. */
  shapeClassName?: string
  title: string
  /** Above the title. */
  intro?: string
  className?: string
  children?: ReactNode
}

/** A block as the app has them, for a picture of it. */
export function Block({
  tone,
  shape,
  shapeClassName,
  title,
  intro,
  className,
  children,
}: BlockProps) {
  const [block, fill] = tones[tone]
  return (
    <div className={cn('relative overflow-hidden', block, className)}>
      {shape && (
        <ShapeArt
          shape={shapeNamed(shape)}
          className={cn(
            'absolute right-0 bottom-0 h-[56%] md:h-[70%]',
            fill,
            shapeClassName,
          )}
        />
      )}
      <div className="relative px-5 py-3.5 md:px-7 md:py-6.5 md:text-lg">
        {intro && <p className="mt-1 mb-5 md:mt-0 md:mb-8">{intro}</p>}
        <p className="text-[min(1.1875rem,28px)] leading-tight font-bold tracking-[-0.02em] max-[22rem]:text-[1.0625rem] md:text-2xl md:leading-tight">
          {title}
        </p>
        {children}
      </div>
    </div>
  )
}

const sizes = {
  usual: 'text-[min(2.625rem,48px)] md:text-[clamp(2.625rem,5.9vw,4.75rem)]',
  large: 'text-[min(4.75rem,100px)] md:text-[clamp(4.75rem,10.3vw,8.25rem)]',
}

type AmountProps = {
  size?: keyof typeof sizes
  className?: string
  children: string
}

export const Amount = ({
  size = 'usual',
  className,
  children,
}: AmountProps) => (
  <p
    className={cn(
      'mt-1 flex items-baseline gap-2 font-black tracking-[-0.04em] md:mt-2.5',
      sizes[size],
      className,
      // Last, as a size would take its place.
      'leading-none',
    )}
  >
    <span className="text-[min(1rem,20px)] leading-[1.5] font-medium tracking-normal md:text-xl">
      GHS
    </span>
    {children}
  </p>
)

type BalancesProps = {
  intro?: string
  owed: string
  kofi: string
  esi: string
  /** Bigger on a phone, where it has the width to itself. */
  isBig?: boolean
}

/** What two people owe, and what that makes together. */
export function Balances({
  intro,
  owed,
  kofi,
  esi,
  isBig = false,
}: BalancesProps) {
  const shapeClassName = isBig ? 'h-[70%]' : undefined
  const amountClassName = isBig ? 'max-md:text-[min(3.5rem,60px)]' : undefined
  return (
    <div className="grid grid-cols-2 grid-rows-[3fr_2fr] gap-1">
      <Block
        tone="you"
        shape="quarter"
        shapeClassName={shapeClassName}
        intro={intro}
        title="You are owed"
        className="col-span-2"
      >
        <Amount
          size="large"
          className={isBig ? 'max-md:text-[min(6.25rem,120px)]' : undefined}
        >
          {owed}
        </Amount>
      </Block>
      <Block
        tone="other"
        shape="circle"
        shapeClassName={shapeClassName}
        title="Kofi owes you"
      >
        <Amount className={amountClassName}>{kofi}</Amount>
      </Block>
      <Block
        tone="other"
        shape="domes"
        shapeClassName={shapeClassName}
        title="Esi owes you"
      >
        <Amount className={amountClassName}>{esi}</Amount>
      </Block>
    </div>
  )
}
