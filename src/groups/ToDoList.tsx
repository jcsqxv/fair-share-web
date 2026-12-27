import { useState } from 'react'
import { Link } from 'react-router'

import { shapeOf } from '@/account/shapes'
import type { components } from '@/api/schema'
import { ActionWord } from '@/balances/ActionWord'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { formatMoney } from '@/money/money'

type ToDo = components['schemas']['ToDoDTO']

const MOST = 4
const FEW = 3

/** A block for each thing that needs the person, leading to it. */
export function ToDoList({ items }: { items: readonly ToDo[] }) {
  const [isAll, setIsAll] = useState(false)
  if (items.length === 0) return null
  const shown = isAll || items.length <= MOST ? items : items.slice(0, FEW)
  return (
    <section aria-label="Needs you">
      <ul className="grid gap-1">
        {shown.map((item) => (
          <li key={item.resourceId}>
            <ToDoBlock item={item} />
          </li>
        ))}
      </ul>
      {items.length > MOST && (
        <div className="px-5 pt-3 md:px-10">
          <Button
            variant="outline"
            aria-expanded={isAll}
            onClick={() => setIsAll(!isAll)}
          >
            {isAll ? 'Show less' : `Show ${items.length - FEW} more`}
          </Button>
        </div>
      )}
    </section>
  )
}

const kinds = {
  SETTLEMENT_DISPUTED: {
    says: 'says your payment didn’t arrive',
    action: 'Fix',
    tone: 'problem',
    block: 'block-problem',
  },
  SETTLEMENT_TO_CONFIRM: {
    says: 'says it’s paid',
    action: 'Check',
    tone: 'waiting',
    block: 'block-waiting',
  },
  JOIN_REQUEST: {
    says: 'wants to join',
    action: 'Answer',
    tone: 'waiting',
    block: 'block-waiting',
  },
} as const

function ToDoBlock({ item }: { item: ToDo }) {
  const { type, person, groupId, groupName, resourceId } = item
  const { says, action, tone, block } = kinds[type]
  const { amount, currency } = item
  return (
    <Link
      to={`/groups/${groupId}/${type === 'JOIN_REQUEST' ? 'people' : `settlements/${resourceId}`}`}
      className={`relative flex min-h-18 pressable items-center gap-4 px-5 py-3 -outline-offset-6 md:px-10 ${block}`}
    >
      <Avatar shape={shapeOf(person.id)} tone={tone} className="size-11" />
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span className="block text-[1.0625rem] leading-tight font-medium md:text-lg md:leading-tight">
          {person.displayName} {says}
        </span>{' '}
        {amount != null && currency && `${formatMoney(amount, currency)}, `}
        {groupName}
      </span>{' '}
      <ActionWord>{action}</ActionWord>
    </Link>
  )
}
