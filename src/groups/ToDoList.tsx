import { useState } from 'react'
import { Link } from 'react-router'

import { shapeOf } from '@/account/shapes'
import type { components } from '@/api/schema'
import { ActionWord } from '@/balances/ActionWord'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { firstName } from '@/expenses/draft'
import { formatMoney } from '@/money/money'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'

type ToDo = components['schemas']['ToDoDTO']

const MOST = 4
const FEW = 3

/** A block for each thing that needs the person, leading to it. */
export function ToDoList({ items }: { items: readonly ToDo[] }) {
  const [isAll, setIsAll] = useState(false)
  if (items.length === 0) return null
  // Several groups mix here, so a first name has to do for all of them.
  const people = new Map(items.map(({ person }) => [person.id, person]))
  const firsts = [...people.values()].map((one) => firstName(one.displayName))
  const nameOf = ({ type, person }: ToDo) => {
    // Admins have to recognise who asks to join.
    if (type === 'JOIN_REQUEST') return person.displayName
    const first = firstName(person.displayName)
    const isShared = firsts.indexOf(first) !== firsts.lastIndexOf(first)
    return isShared ? person.displayName : first
  }
  const shown = isAll || items.length <= MOST ? items : items.slice(0, FEW)
  return (
    <section aria-label="Needs you">
      <ul className="grid gap-1">
        {shown.map((item) => (
          <li key={item.resourceId}>
            <ToDoBlock item={item} name={nameOf(item)} />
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
    says: 'says they paid you',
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

function ToDoBlock({ item, name }: { item: ToDo; name: string }) {
  useHidden()
  const { type, person, groupId, groupName, resourceId } = item
  const { says, action, tone, block } = kinds[type]
  const { amount, currency } = item
  return (
    <Link
      to={`/groups/${groupId}/${type === 'JOIN_REQUEST' ? 'people' : `settlements/${resourceId}`}`}
      className={`relative flex min-h-18 pressable items-center gap-x-4 gap-y-1.5 px-5 py-3 -outline-offset-6 flex-wrap md:px-10 ${block}`}
    >
      <Avatar shape={shapeOf(person.id)} tone={tone} className="size-11" />
      <span className="min-w-0 flex-1 wrap-anywhere basis-[5rem]">
        <span className="block text-md leading-tight font-medium md:text-lg md:leading-tight">
          {name} {says}
        </span>{' '}
        {amount != null &&
          currency &&
          heard(`${formatMoney(amount, currency)}, `)}
        {groupName}
      </span>{' '}
      <span className="ml-auto flex shrink-0">
        <ActionWord>{action}</ActionWord>
      </span>
    </Link>
  )
}
