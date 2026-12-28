import type { ReactNode } from 'react'

import { shapes, type Shape } from '@/account/shapes'
import { ShapeArt } from '@/components/ShapeArt'
import { Avatar } from '@/components/ui/avatar'

const shapeNamed = (name: string): Shape =>
  shapes.find((shape) => shape.name === name && shape.turn === 0)!

const [quarter, circle, domes, diamond] = [
  'quarter',
  'circle',
  'domes',
  'diamond',
].map(shapeNamed) as [Shape, Shape, Shape, Shape]

const tones = {
  you: ['block-you', 'fill-you-shape'],
  other: ['block-other', 'fill-other-shape'],
  waiting: ['block-waiting', 'fill-waiting-shape'],
  settled: ['bg-settled', ''],
} as const

type BlockProps = {
  tone: keyof typeof tones
  shape?: Shape
  title: string
  className?: string
  children?: ReactNode
}

function Block({ tone, shape, title, className = '', children }: BlockProps) {
  const [block, fill] = tones[tone]
  return (
    <div className={`relative overflow-hidden ${block} ${className}`}>
      {shape && (
        <ShapeArt
          shape={shape}
          className={`absolute right-0 bottom-0 h-[56%] md:h-[70%] ${fill}`}
        />
      )}
      <div className="relative px-5 py-3.5 md:px-7 md:py-6.5 md:text-lg">
        <p className="text-[1.1875rem] leading-tight font-bold tracking-[-0.02em] md:text-2xl md:leading-tight">
          {title}
        </p>
        {children}
      </div>
    </div>
  )
}

const sizes = {
  usual: 'text-[2.625rem] md:text-[clamp(2.625rem,5.9vw,4.75rem)]',
  large: 'text-[4.75rem] md:text-[clamp(4.75rem,10.3vw,8.25rem)]',
}

type AmountProps = {
  size?: keyof typeof sizes
  className?: string
  children: string
}

const Amount = ({ size = 'usual', className = '', children }: AmountProps) => (
  <p
    className={`mt-1 flex items-baseline gap-2 leading-none font-black tracking-[-0.04em] md:mt-2.5 ${sizes[size]} ${className}`}
  >
    <span className="text-base font-medium tracking-normal md:text-xl">
      GHS
    </span>
    {children}
  </p>
)

const Groups = () => (
  <div className="grid grid-cols-2 gap-1">
    <Block tone="you" shape={quarter} title="Flat 4B">
      Rent, food and bills
    </Block>
    <Block tone="other" shape={circle} title="Lisbon trip">
      4 days
    </Block>
    <Block tone="other" shape={domes} title="Friday lunch">
      Every week
    </Block>
    <Block tone="you" shape={diamond} title="Mum’s birthday">
      One present
    </Block>
  </div>
)

const You = () => <Avatar shape={quarter} tone="you" className="size-7" />

const Expense = () => (
  <div className="grid grid-rows-[1fr_auto]">
    <Block tone="you" shape={quarter} title="Light bill">
      <Amount className="max-md:absolute max-md:top-3.5 max-md:right-5 max-md:mt-0">
        330
      </Amount>
    </Block>
    <dl className="px-5 pt-0.5 md:pt-2.5 md:pr-10 md:pb-6.5 md:pl-7 md:text-lg">
      {[
        [
          'Paid by',
          <>
            <span className="mr-2">You</span>
            <You />
          </>,
        ],
        [
          'Split',
          <>
            <span className="mr-2">Equally, all 3</span>
            <You />
            <Avatar shape={circle} className="size-7" />
            <Avatar shape={domes} className="size-7" />
          </>,
        ],
        ['Recurring', 'Every month'],
        ['Photos', 'The receipt'],
      ].map(([term, value], index) => (
        <div
          key={index}
          className="flex min-h-11.75 items-center justify-between gap-4 border-b md:min-h-17 md:last:border-b-0"
        >
          <dt className="text-muted-foreground">{term}</dt>
          <dd className="flex items-center gap-1 font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  </div>
)

const Balances = () => (
  <div className="grid grid-cols-2 grid-rows-[3fr_2fr] gap-1">
    <Block
      tone="you"
      shape={quarter}
      title="You are owed"
      className="col-span-2"
    >
      <Amount size="large">140</Amount>
    </Block>
    <Block tone="other" shape={circle} title="Kofi owes you">
      <Amount>50</Amount>
    </Block>
    <Block tone="other" shape={domes} title="Esi owes you">
      <Amount>90</Amount>
    </Block>
  </div>
)

const Payment = () => (
  <div className="grid grid-rows-[3fr_2fr_auto] gap-1">
    <Block tone="waiting" shape={circle} title="Kofi says it’s paid">
      <Amount>50</Amount>
      <p className="mt-1 md:mt-3">With a photo of the transfer</p>
    </Block>
    <Block tone="other" shape={circle} title="You say it arrived">
      Now it counts
    </Block>
    <Block tone="settled" title="You and Kofi are square" />
  </div>
)

const pictures = [Groups, Expense, Balances, Payment]

/** What a step looks like in the app, made of its own blocks. */
export function Picture({ step }: { step: number }) {
  const Shown = pictures[step - 1]
  return Shown && <Shown />
}
