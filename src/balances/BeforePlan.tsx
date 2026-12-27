import type { Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import { Section } from '@/components/Section'
import { Avatar } from '@/components/ui/avatar'
import type { Person } from '@/expenses/draft'
import { formatMoney } from '@/money/money'

type BeforePlanProps = {
  balances: components['schemas']['BalanceSummaryDTO']
  people: ReadonlyMap<string, Person>
  shapes: ReadonlyMap<string, Shape>
}

/** Who owes whom, as the expenses and payments left it. */
export function BeforePlan({ balances, people, shapes }: BeforePlanProps) {
  const { raw, simplified, currency } = balances
  if (raw.length === 0) return null
  const isOwn = ({ fromUserId, toUserId }: (typeof raw)[number]) =>
    [fromUserId, toUserId].some((userId) => people.get(userId)?.isYou)
  return (
    <Section title="Before the plan">
      <p className="-mt-2 mb-4 text-[1.0625rem] text-muted-foreground">
        {simplified.length === 0
          ? 'These debts cancel each other out, so nobody has to pay.'
          : 'Who owes whom, before the payments are combined.'}
      </p>
      <ul>
        {raw
          .toSorted((a, b) => Number(isOwn(b)) - Number(isOwn(a)))
          .map((debt) => {
            const from = people.get(debt.fromUserId)
            const to = people.get(debt.toUserId)
            return (
              <li
                key={`${debt.fromUserId} ${debt.toUserId}`}
                className="flex min-h-13 items-center justify-between gap-4 border-t py-2 text-lg leading-tight"
              >
                <span className="flex min-w-0 items-center gap-3 text-muted-foreground">
                  <Avatar
                    shape={shapes.get(debt.fromUserId)}
                    tone="quiet"
                    className="size-8"
                  />
                  <span className="min-w-0 wrap-anywhere">
                    {from?.short} {from?.isYou ? 'owe' : 'owes'}{' '}
                    {to?.isYou ? 'you' : to?.short}
                  </span>
                </span>
                <span className="font-bold whitespace-nowrap">
                  {formatMoney(debt.amount, currency)}
                </span>
              </li>
            )
          })}
      </ul>
    </Section>
  )
}
