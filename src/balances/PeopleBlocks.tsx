import type { CSSProperties, ReactNode } from 'react'

type Balance = { userId: string; amount: number }

export const MOST_PEOPLE = 5

type PeopleBlocksProps<Item extends Balance> = {
  /** Five at most, the largest first. */
  people: readonly Item[]
  /** On a phone, one below the other in half the width. */
  isColumn?: boolean
  children: (person: Item) => ReactNode
}

/** Blocks for other people, with more room for those with more money. */
export function PeopleBlocks<Item extends Balance>({
  people,
  isColumn = false,
  children,
}: PeopleBlocksProps<Item>) {
  return (
    <ul
      style={{ '--rows': rowHeights(people) } as CSSProperties}
      className="grid grow auto-rows-[minmax(7rem,1fr)] grid-cols-6 gap-1 md:auto-rows-auto md:grid-rows-(--rows)"
    >
      {people.map((person, index) => (
        <li
          key={person.userId}
          className={`min-w-0 ${width(index, people.length, isColumn)}`}
        >
          {children(person)}
        </li>
      ))}
    </ul>
  )
}

// How many people go beside each other, in the first row and in the second.
const rowSizes = [[], [1], [1, 1], [1, 2], [2, 2], [2, 3]]

/** Rows as tall as what is owed in them, within reason. */
function rowHeights(people: readonly Balance[]): string {
  const [firstRow = 0] = rowSizes[people.length]!
  const sum = (some: readonly Balance[]) =>
    some.reduce((total, { amount }) => total + Math.abs(amount), 0)
  const top = sum(people.slice(0, firstRow))
  // Without limits, a tiny debt beside a huge one makes the page endless.
  const share = Math.min(
    70,
    Math.max(30, Math.round((100 * top) / (sum(people) || 1))),
  )
  return people.length === 1
    ? '1fr'
    : `minmax(8.125rem, ${share}fr) minmax(8.125rem, ${100 - share}fr)`
}

/** Out of six columns. A phone has room for two people at most. */
function width(index: number, count: number, isColumn: boolean): string {
  const [firstRow = 0, secondRow = 0] = rowSizes[count]!
  const inRow = index < firstRow ? firstRow : secondRow
  const onPhone =
    isColumn || count < 3 || (count % 2 === 1 && index === count - 1)
      ? 'col-span-6'
      : 'col-span-3'
  const onDesktop = { 1: 'md:col-span-6', 2: 'md:col-span-3' }[inRow]
  return `${onPhone} ${onDesktop ?? 'md:col-span-2'}`
}
