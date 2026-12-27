import type { Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import { Section } from '@/components/Section'
import { Avatar } from '@/components/ui/avatar'
import { formatAmount, formatMoney } from '@/money/money'
import type { Person } from './draft'

type ExpensePayersProps = {
  expense: components['schemas']['ExpenseDetailDTO']
  people: readonly Person[]
  shapes: ReadonlyMap<string, Shape>
}

export function ExpensePayers({ expense, people, shapes }: ExpensePayersProps) {
  const { payers, groupAmount, groupCurrency } = expense
  return (
    <Section
      title={
        payers.length === 1
          ? 'Paid by'
          : `${payers.length} people paid ${formatMoney(groupAmount, groupCurrency)}`
      }
    >
      <ul>
        {people.map(({ userId, name, isYou, left }) => {
          const payer = payers.find((one) => one.userId === userId)
          if (!payer) return null
          return (
            <li
              key={userId}
              className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t py-3.5"
            >
              <Avatar
                shape={shapes.get(userId)}
                tone={isYou ? 'you' : 'other'}
                className="size-11"
              />
              <span className="min-w-0 flex-[1_1_7rem] text-lg leading-tight font-bold wrap-anywhere">
                {left ? `${name} (left)` : name}
              </span>
              <span className="text-[1.1875rem] font-bold md:text-[1.375rem]">
                {formatAmount(payer.groupAmount, groupCurrency)}
              </span>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
