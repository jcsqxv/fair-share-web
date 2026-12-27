import { useState } from 'react'

import type { Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import { Fact, Facts, Section } from '@/components/Section'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { formatAmount, formatMoney } from '@/money/money'
import type { Person } from './draft'
import { MOST_BLOCKS, ShareBlocks } from './ShareBlocks'

type Expense = components['schemas']['ExpenseDetailDTO']
type Share = { person: Person; amount: number }

type SharesProps = {
  expense: Expense
  people: readonly Person[]
  shapes: ReadonlyMap<string, Shape>
}

/** A longer list starts with a few people, and can be searched. */
const MOST_PEOPLE = 12
const FIRST_PEOPLE = 8

/** The person themselves first, then the largest shares. */
const sharesOf = ({ splits }: Expense, people: readonly Person[]): Share[] =>
  people
    .flatMap((person) => {
      const split = splits.find(({ userId }) => userId === person.userId)
      return split ? { person, amount: split.groupAmount } : []
    })
    .toSorted(
      (a, b) =>
        Number(b.person.isYou) - Number(a.person.isYou) || b.amount - a.amount,
    )

/** Everyone's share as a block, or the person's own beside all the others. */
export function ExpenseBlocks({ expense, people, shapes }: SharesProps) {
  const shares = sharesOf(expense, people)
  const money = (amount: number) => formatAmount(amount, expense.groupCurrency)
  const isShort = shares.length <= MOST_BLOCKS
  const own = isShort ? shares : shares.filter(({ person }) => person.isYou)
  const others = isShort ? [] : shares.filter(({ person }) => !person.isYou)
  const theirs = others.reduce((sum, { amount }) => sum + amount, 0)
  return (
    <ShareBlocks
      blocks={[
        ...own.map(({ person: { userId, short, isYou }, amount }) => ({
          key: userId,
          className: isYou ? 'block-you' : 'block-other',
          // Beside many others, a share by size would be too thin to read.
          size: isShort ? amount : 100,
          title: isShort ? short : 'Your share',
          amount: money(amount),
          shape: shapes.get(userId),
          shapeClassName: isYou ? 'fill-you-shape' : 'fill-other-shape',
        })),
        ...(others.length > 0
          ? [
              {
                key: 'others',
                className: 'block-other',
                size: 135,
                title: `${others.length} ${own.length > 0 ? 'others' : 'people'}`,
                amount: money(theirs),
              },
            ]
          : []),
      ]}
    />
  )
}

/** What the blocks leave out: who owes whom, or each of many people. */
export function ExpenseShares(props: SharesProps) {
  const { expense, people } = props
  return expense.splits.length <= MOST_BLOCKS ? (
    <Outcome expense={expense} people={people} />
  ) : (
    <Everyone {...props} />
  )
}

function Outcome({ expense, people }: Omit<SharesProps, 'shapes'>) {
  const { payers, splits, groupAmount, groupCurrency, splitType } = expense
  const amountOf = (parts: Expense['payers'] | Expense['splits'], id: string) =>
    parts.find(({ userId }) => userId === id)?.groupAmount ?? 0
  const changes = people
    .map((person) => ({
      person,
      net: amountOf(payers, person.userId) - amountOf(splits, person.userId),
    }))
    .filter(({ net }) => net !== 0)
  return (
    <Section
      title={`${formatMoney(groupAmount, groupCurrency)}, ${
        splitType === 'EQUAL' ? 'split equally' : 'exact amounts'
      }`}
    >
      {changes.length === 0 ? (
        <p className="border-t pt-3 text-[1.0625rem]">
          Nobody owes anybody. What each person paid is exactly their share.
        </p>
      ) : (
        <Facts>
          {changes.map(({ person: { userId, short, isYou }, net }) => (
            <Fact
              key={userId}
              term={`${short} ${
                net > 0
                  ? isYou
                    ? 'get back'
                    : 'gets back'
                  : isYou
                    ? 'owe'
                    : 'owes'
              }`}
            >
              {formatMoney(Math.abs(net), groupCurrency)}
            </Fact>
          ))}
        </Facts>
      )}
    </Section>
  )
}

function Everyone({ expense, people, shapes }: SharesProps) {
  const { groupCurrency, splitType } = expense
  const shares = sharesOf(expense, people)
  const [search, setSearch] = useState('')
  const [isOpen, setIsOpen] = useState(false)

  const [first] = shares
  const isSame =
    splitType === 'EQUAL' &&
    shares.every(({ amount }) => amount === first?.amount)
  const isLong = shares.length > MOST_PEOPLE
  const wanted = search.trim().toLowerCase()
  const found = shares.filter(({ person }) =>
    person.name.toLowerCase().includes(wanted),
  )
  const shown =
    isLong && !isOpen && !wanted ? found.slice(0, FIRST_PEOPLE) : found

  return (
    <Section
      title={`${shares.length} people, ${
        isSame && first
          ? `${formatMoney(first.amount, groupCurrency)} each`
          : splitType === 'EQUAL'
            ? 'split equally'
            : 'exact amounts'
      }`}
    >
      {isLong && (
        <Field label="Find someone" className="mb-4">
          {(control) => (
            <Input
              {...control}
              type="search"
              placeholder="Name"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              autoComplete="off"
            />
          )}
        </Field>
      )}
      <ul
        className={`grid gap-1 ${isSame ? 'grid-cols-[repeat(auto-fill,minmax(9.25rem,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(min(100%,18.75rem),1fr))]'}`}
      >
        {shown.map(
          ({ person: { userId, name, short, isYou, left }, amount }) => (
            <li
              key={userId}
              className="flex min-w-0 items-center gap-3 bg-muted pr-4 text-[1.0625rem] leading-tight font-semibold"
            >
              <Avatar
                shape={shapes.get(userId)}
                tone={isYou ? 'you' : 'other'}
                className={`h-auto self-stretch ${isSame ? 'min-h-12 w-12' : 'min-h-14 w-14'}`}
              />
              <span className="min-w-0 flex-1 wrap-anywhere">
                {isSame ? short : name}
                {left && ' (left)'}
              </span>
              {!isSame && (
                <span className="font-extrabold">
                  {formatAmount(amount, groupCurrency)}
                </span>
              )}
            </li>
          ),
        )}
      </ul>
      {isLong && (
        <p role="status" className="text-[1.0625rem]">
          {found.length === 0 && 'Nobody by that name shares this expense.'}
        </p>
      )}
      {isLong && !isOpen && !wanted && (
        <Button
          variant="outline"
          className="mt-3.5"
          onClick={() => setIsOpen(true)}
        >
          Show all {shares.length}
        </Button>
      )}
    </Section>
  )
}
