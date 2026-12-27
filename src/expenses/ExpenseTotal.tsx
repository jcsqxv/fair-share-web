import type { CSSProperties } from 'react'

import type { Shape } from '@/account/shapes'
import { useAccount } from '@/account/useAccount'
import type { components } from '@/api/schema'
import { dayInText } from '@/app/dates'
import { ShapeArt } from '@/components/ShapeArt'
import { BlockAmount } from '@/money/BlockAmount'
import { formatAmount, formatMoney } from '@/money/money'
import { describePaid } from './describePaid'
import type { Person } from './draft'

type Expense = components['schemas']['ExpenseDetailDTO']

type ExpenseTotalProps = {
  expense: Expense
  people: readonly Person[]
  shapes: ReadonlyMap<string, Shape>
  /** Who deleted it, if that's known: "you" or a name. */
  deletedBy: string | undefined
}

/** What it cost, who paid and the person's share, coloured by who paid. */
export function ExpenseTotal({
  expense,
  people,
  shapes,
  deletedBy,
}: ExpenseTotalProps) {
  const { groupAmount, groupCurrency, payers, deleted, deletedAt } = expense
  const you = people.find(({ isYou }) => isYou)?.userId
  const own = payers.find(({ userId }) => userId === you)?.groupAmount ?? 0
  const isShared = !deleted && own > 0 && own < groupAmount
  const [block, art] = deleted
    ? ['bg-settled', 'fill-settled-shape']
    : own > 0
      ? ['block-you', 'fill-you-shape']
      : ['block-other', 'fill-other-shape']
  const shape = shapes.get((own > 0 ? you : payers[0]?.userId) ?? '')
  return (
    <section
      aria-label="Total"
      // Divided the way the payments were.
      style={
        isShared
          ? ({ '--part': `${(100 * own) / groupAmount}%` } as CSSProperties)
          : undefined
      }
      className={`relative overflow-hidden px-5 py-6 md:px-10 ${isShared ? 'bg-[linear-gradient(90deg,var(--you)_0_var(--part),transparent_var(--part)_calc(var(--part)+4px),var(--other)_calc(var(--part)+4px))]' : block}`}
    >
      {!isShared && shape && (
        <ShapeArt
          shape={shape}
          className={`absolute right-0 bottom-0 h-[72%] max-w-full ${art}`}
        />
      )}
      <div className="relative flex flex-wrap items-end justify-between gap-x-10 gap-y-4 text-[1.0625rem]">
        <div className="min-w-0 flex-[1_1_20rem]">
          <BlockAmount
            minorUnits={groupAmount}
            currency={groupCurrency}
            isExact
            size="total"
          />
          <p className="mt-3.5 leading-snug font-medium wrap-anywhere">
            {deleted
              ? deletedBy
                ? `Deleted by ${deletedBy}${deletedAt ? ` ${dayInText(deletedAt)}` : ''}, so it doesn’t count`
                : 'Deleted, so it doesn’t count'
              : describePaid(expense, people)}
          </p>
        </div>
        {!deleted && <YourShare expense={expense} you={you} />}
      </div>
    </section>
  )
}

function YourShare({
  expense: { splits, groupCurrency },
  you,
}: {
  expense: Expense
  you: string | undefined
}) {
  const currency = useAccount().data?.defaultCurrency
  const share = splits.find(({ userId }) => userId === you)
  if (!share) return <p>Not split with you</p>
  const { groupAmount, targetAmount, targetCurrency } = share
  const isOther = targetCurrency !== groupCurrency
  return (
    <p className="leading-[1.35] md:text-right">
      Your share{' '}
      <b className="block text-[1.375rem] font-bold">
        {isOther
          ? formatMoney(groupAmount, groupCurrency)
          : formatAmount(groupAmount, groupCurrency)}
      </b>{' '}
      {isOther && (
        <span>
          {formatMoney(targetAmount, targetCurrency)}
          {/* It keeps the one they had when it was saved. */}
          {targetCurrency === currency && ', in your currency'}
        </span>
      )}
    </p>
  )
}
