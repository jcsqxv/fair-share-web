import type { Shape } from '@/account/shapes'
import { useAccount } from '@/account/useAccount'
import type { components } from '@/api/schema'
import { ShapeArt } from '@/components/ShapeArt'
import { BlockAmount } from '@/money/BlockAmount'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import { formatAmount, formatMoney } from '@/money/money'
import type { Person } from './draft'

type Schemas = components['schemas']
type Expense = Pick<
  Schemas['ExpenseDetailDTO'],
  'groupAmount' | 'groupCurrency' | 'payers'
> & {
  splits: readonly Pick<
    Schemas['ExpenseSplitDTO'],
    'userId' | 'groupAmount' | 'targetAmount' | 'targetCurrency'
  >[]
}

type ExpenseTotalProps = {
  expense: Expense
  people: readonly Person[]
  shapes: ReadonlyMap<string, Shape>
  /** Who paid, or why it doesn't count. */
  note: string
  /** Grey, for one that doesn't count for now. */
  isQuiet?: boolean
  hasShare?: boolean
}

/**
 * What it cost, who paid and the person's share. Coloured as theirs when they
 * paid any of it, with a bar that shows how much.
 */
export function ExpenseTotal({
  expense,
  people,
  shapes,
  note,
  isQuiet = false,
  hasShare = true,
}: ExpenseTotalProps) {
  const { groupAmount, groupCurrency, payers } = expense
  const you = people.find(({ isYou }) => isYou)?.userId
  const own = payers.find(({ userId }) => userId === you)?.groupAmount ?? 0
  // The bar would show how much.
  const isHidden = useHidden()
  const isShared = !isHidden && !isQuiet && own > 0 && own < groupAmount
  const [block, art] = isQuiet
    ? ['bg-settled', 'fill-settled-shape']
    : own > 0
      ? ['block-you', 'fill-you-shape']
      : ['block-other', 'fill-other-shape']
  const shape = shapes.get((own > 0 ? you : payers[0]?.userId) ?? '')
  return (
    <section
      aria-label="Total"
      className={`relative overflow-hidden px-5 pt-6 md:px-10 ${isShared ? 'pb-9' : 'pb-6'} ${block}`}
    >
      {shape && (
        <ShapeArt
          shape={shape}
          className={`absolute right-0 h-[72%] max-w-full ${isShared ? 'bottom-3' : 'bottom-0'} ${art}`}
        />
      )}
      <div className="relative flex flex-wrap items-end justify-between gap-x-10 gap-y-4 text-md">
        <div className="min-w-0 flex-[1_1_20rem]">
          <BlockAmount
            minorUnits={groupAmount}
            currency={groupCurrency}
            isExact
            size="total"
          />
          <p className="mt-3.5 leading-snug font-medium wrap-anywhere">
            {heard(note)}
          </p>
        </div>
        {hasShare && <YourShare expense={expense} you={you} />}
      </div>
      {/* The sentence above says the same in numbers. */}
      {isShared && (
        <div
          aria-hidden="true"
          data-slot="paid-bar"
          className="absolute inset-x-0 bottom-0 flex h-3 gap-1 bg-background"
        >
          <span
            className="bg-you-icon"
            style={{ width: `${(100 * own) / groupAmount}%` }}
          />
          <span className="flex-1 bg-other-icon" />
        </div>
      )}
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
  useHidden()
  const currency = useAccount().data?.defaultCurrency
  const share = splits.find(({ userId }) => userId === you)
  if (!share) return <p>You have no share</p>
  const { groupAmount, targetAmount, targetCurrency } = share
  const isOther = targetCurrency !== groupCurrency
  return (
    <p className="leading-[1.35] md:text-right">
      Your share{' '}
      <b className="block text-[1.375rem] font-bold">
        {heard(
          isOther
            ? formatMoney(groupAmount, groupCurrency)
            : formatAmount(groupAmount, groupCurrency),
        )}
      </b>{' '}
      {isOther && (
        <span>
          {heard(formatMoney(targetAmount, targetCurrency))}
          {/* It keeps the one they had when it was saved. */}
          {targetCurrency === currency && ', in your currency'}
        </span>
      )}
    </p>
  )
}
