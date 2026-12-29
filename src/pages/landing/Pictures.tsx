import type { ReactNode } from 'react'
import { cn } from 'cn'
import { Check } from 'lucide-react'

import { shapeNamed } from '@/account/shapes'
import { ShapeArt } from '@/components/ShapeArt'
import { Avatar } from '@/components/ui/avatar'
import { nth } from './nth'

// The pictures of the landing page. Screen readers get a sentence in their
// place, and `stage.ts` moves them by their `data-` attributes.

const people = {
  You: { shape: 'quarter', tone: 'you' },
  Kofi: { shape: 'circle', tone: 'other' },
  Esi: { shape: 'domes', tone: 'other' },
} as const
type Name = keyof typeof people

type BlockProps = {
  tone: 'you' | 'other' | 'waiting' | 'settled' | 'quiet'
  /** Whose shape, and where in the block. */
  shape?: Name
  /** The shape in the middle, as the person's own block has it. */
  isPerson?: boolean
  className?: string
  /** Its turn to appear. */
  order?: number
  children: ReactNode
}

export function Block({
  tone,
  shape,
  isPerson = false,
  className,
  order,
  children,
}: BlockProps) {
  return (
    <div
      data-turns=""
      data-tile={order === undefined ? undefined : ''}
      style={order === undefined ? undefined : nth(order)}
      className={cn('lp-block', `lp-${tone}`, className)}
    >
      {shape && (
        <ShapeArt
          shape={shapeNamed(people[shape].shape)}
          className={isPerson ? 'lp-person' : 'lp-shape'}
        />
      )}
      <div data-words="" className="lp-words">
        {children}
      </div>
    </div>
  )
}

const Title = ({ children }: { children: string }) => (
  <p className="lp-title">{children}</p>
)
const Line = ({ children }: { children: string }) => (
  <p className="lp-line">{children}</p>
)

/** An amount. One with `from` counts from there while its block grows. */
const Sum = ({ to, from }: { to: number; from?: number }) => (
  <p className="lp-sum">
    <span>GHS</span>
    <span data-count={from === undefined ? undefined : from} data-to={to}>
      {to}
    </span>
  </p>
)

/** What two people owe, and what that makes together. */
function Standing({ intro, how }: { intro: string; how?: [string, string] }) {
  return (
    <div className="lp-three">
      <Block tone="you" shape="You" order={0} className="lp-wide">
        <Title>You are owed</Title>
        <Line>{intro}</Line>
        <Sum from={0} to={150} />
      </Block>
      <Block tone="other" shape="Kofi" order={1}>
        <Title>Kofi owes you</Title>
        {how && <Line>{how[0]}</Line>}
        <Sum from={0} to={60} />
      </Block>
      <Block tone="other" shape="Esi" order={2}>
        <Title>Esi owes you</Title>
        {how && <Line>{how[1]}</Line>}
        <Sum from={0} to={90} />
      </Block>
    </div>
  )
}

export const Weekend = () => <Standing intro="After a weekend in Cape Coast" />

export const WhoOwes = () => (
  <Standing
    intro="You paid 300, and 150 was your own part"
    how={['Paid 90 of 150', 'Paid 60 of 150']}
  />
)

export const Group = () => (
  <div className="lp-four">
    <Block tone="settled" order={0} className="lp-wide">
      <p className="lp-title lp-name">Cape Coast weekend</p>
      <Line>3 people, in Ghanaian cedi</Line>
    </Block>
    {(Object.keys(people) as Name[]).map((name, index) => (
      <Block
        key={name}
        tone={people[name].tone}
        shape={name}
        isPerson
        order={index + 1}
      >
        <Title>{name}</Title>
        <Line>{index === 0 ? 'Made the group' : 'Joined with the link'}</Line>
      </Block>
    ))}
  </div>
)

const paid: [string, Name, string][] = [
  ['Hotel', 'You', '300.00'],
  ['Fuel', 'Kofi', '90.00'],
  ['Dinner', 'Esi', '60.00'],
]

export const Expenses = () => (
  <div className="lp-list">
    <ul>
      {paid.map(([title, name, amount], index) => (
        <li key={title} data-tile="" data-turns="" style={nth(index)}>
          <Avatar
            shape={shapeNamed(people[name].shape)}
            tone={people[name].tone}
            className="lp-chip"
          />
          <p data-words="" className="min-w-0 flex-1 leading-tight">
            <span className="lp-item">{title}</span>
            <span className="lp-by">{name} paid</span>
          </p>
          <p className="lp-paid">{amount}</p>
        </li>
      ))}
    </ul>
    <Block tone="settled" order={3}>
      <Title>Together</Title>
      <Sum from={0} to={450} />
      <Line>That’s GHS 150 each</Line>
    </Block>
  </div>
)

export const Payment = () => (
  <div className="lp-three">
    <Block tone="you" shape="You" order={0} className="lp-wide">
      <Title>You are owed</Title>
      <p data-before="" className="lp-line">
        You paid 300, and 150 was your own part
      </p>
      <Sum from={150} to={90} />
    </Block>
    <div data-flip="" className="lp-flip" style={nth(1)}>
      <Block tone="waiting" shape="Kofi" order={1} className="lp-was">
        <Title>Kofi says they paid you</Title>
        <Line>By mobile money, today</Line>
        <Sum to={60} />
      </Block>
      <div className="lp-block lp-settled lp-now">
        <div className="lp-words">
          <Check data-tick="" aria-hidden="true" className="lp-tick" />
          <Title>You and Kofi are square</Title>
        </div>
      </div>
    </div>
    <Block tone="other" shape="Esi" order={2}>
      <Title>Esi owes you</Title>
      <Line>Paid 60 of 150</Line>
      <Sum to={90} />
    </Block>
  </div>
)
