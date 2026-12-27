import type { CSSProperties } from 'react'
import { Link } from 'react-router'

import type { Shape } from '@/account/shapes'
import { useAccount } from '@/account/useAccount'
import type { components } from '@/api/schema'
import { LogoMark } from '@/components/Logo'
import { ShapeArt } from '@/components/ShapeArt'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useMembers } from '@/groups/useMembers'
import { BlockAmount } from '@/money/BlockAmount'
import { formatMoney } from '@/money/money'
import { personalBalances, type PersonalBalance } from './standing'
import { useBalances, useClaims } from './useBalances'

type Settlement = components['schemas']['SettlementDTO']

const MOST_PEOPLE = 5

/** Where the person stands in a group, and with each of the others. */
export function GroupStanding({ groupId }: { groupId: string }) {
  const account = useAccount()
  const balances = useBalances(groupId)
  const claims = useClaims(groupId)
  const { shapes } = useMembers(groupId)
  const you = account.data?.id

  if (balances.isLoadingError) {
    return (
      <Notice
        role="alert"
        tone="problem"
        action={
          <Button variant="outline" onClick={() => void balances.refetch()}>
            Try again
          </Button>
        }
      >
        Couldn’t load the balances.
      </Notice>
    )
  }
  if (!balances.data || !you) {
    return (
      <div role="status">
        <span className="sr-only">Loading the balances…</span>
        <div className="flex flex-wrap gap-1" aria-hidden="true">
          <div className="h-59 grow basis-full bg-settled md:h-125 md:basis-0" />
          <div className="h-59 grow basis-full bg-muted md:h-125 md:basis-0" />
        </div>
      </div>
    )
  }

  const { currency, totalOwed, totalOwing, raw } = balances.data
  const waiting = claims.data ?? []
  // Only for someone who owes: the block of someone owed has to say so.
  const paidBy = ({ userId, amount }: PersonalBalance) =>
    amount > 0 ? waiting.filter(({ payer }) => payer.id === userId) : []

  // Whoever says they paid comes first, or they could be left out.
  const everyone = personalBalances(raw, you).toSorted(
    (a, b) => Number(paidBy(b).length > 0) - Number(paidBy(a).length > 0),
  )
  const people = everyone.slice(0, MOST_PEOPLE)
  const rest = everyone.slice(MOST_PEOPLE)
  const total = totalOwed - totalOwing
  const beside = [total, ...people.map(({ amount }) => amount)]

  // One payment from someone shown fits in their block. Others need a line.
  const [first] = waiting
  const inBlock =
    waiting.length === 1 &&
    people.some(
      ({ userId, amount }) => userId === first?.payer.id && amount > 0,
    )

  return (
    <section aria-label="Balances">
      <div className="flex flex-wrap gap-1">
        <OwnBlock
          total={total}
          currency={currency}
          beside={beside}
          people={everyone}
          shape={shapes.get(you)}
        />
        {people.length > 0 && (
          <div className="flex min-w-0 grow basis-full flex-col gap-1 md:min-h-125 md:basis-0">
            <ul
              style={{ '--rows': rowHeights(people) } as CSSProperties}
              className="grid grow auto-rows-[minmax(7rem,1fr)] grid-cols-6 gap-1 md:auto-rows-auto md:grid-rows-(--rows)"
            >
              {people.map((person, index) => (
                <li
                  key={person.userId}
                  className={`min-w-0 ${width(index, people.length)}`}
                >
                  <PersonBlock
                    person={person}
                    currency={currency}
                    beside={beside}
                    shape={shapes.get(person.userId)}
                    paid={paidBy(person)}
                    review={
                      inBlock && person.userId === first?.payer.id
                        ? `/groups/${groupId}/settlements/${first.id}`
                        : undefined
                    }
                  />
                </li>
              ))}
            </ul>
            {rest.length > 0 && (
              <RestOfPeople groupId={groupId} rest={rest} currency={currency} />
            )}
          </div>
        )}
      </div>
      {first && !inBlock && <Claims groupId={groupId} claims={waiting} />}
      {claims.isLoadingError && (
        <Notice
          role="alert"
          tone="problem"
          className="mt-1"
          action={
            <Button variant="outline" onClick={() => void claims.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn’t check for payments to you.
        </Notice>
      )}
    </section>
  )
}

// How many people go beside each other, in the first row and in the second.
const rowSizes = [[], [1], [1, 1], [1, 2], [2, 2], [2, 3]]

/** Rows as tall as what is owed in them, within reason. */
function rowHeights(people: readonly PersonalBalance[]): string {
  const [firstRow = 0] = rowSizes[people.length]!
  const sum = (some: readonly PersonalBalance[]) =>
    some.reduce((total, { amount }) => total + Math.abs(amount), 0)
  const top = sum(people.slice(0, firstRow))
  // Without limits, a tiny debt beside a huge one makes the page endless.
  const share = Math.min(
    70,
    Math.max(30, Math.round((100 * top) / sum(people))),
  )
  return people.length === 1
    ? '1fr'
    : `minmax(8.125rem, ${share}fr) minmax(8.125rem, ${100 - share}fr)`
}

/** Out of six columns. A phone has room for two people at most. */
function width(index: number, count: number): string {
  const [firstRow = 0, secondRow = 0] = rowSizes[count]!
  const inRow = index < firstRow ? firstRow : secondRow
  const onPhone =
    count < 3 || (count % 2 === 1 && index === count - 1)
      ? 'col-span-6'
      : 'col-span-3'
  const onDesktop = { 1: 'md:col-span-6', 2: 'md:col-span-3' }[inRow]
  return `${onPhone} ${onDesktop ?? 'md:col-span-2'}`
}

type OwnBlockProps = {
  total: number
  currency: string
  beside: readonly number[]
  people: readonly PersonalBalance[]
  shape: Shape | undefined
}

function OwnBlock({ total, currency, beside, people, shape }: OwnBlockProps) {
  if (total === 0) {
    return (
      <div className="flex grow basis-full items-center gap-4 bg-settled px-5 py-7 text-[1.75rem] font-extrabold tracking-tight md:basis-0 md:px-10 md:py-10 md:text-4xl">
        <LogoMark className="size-11" />
        {people.length === 0 ? 'You’re square' : 'You’re square overall'}
      </div>
    )
  }

  const owed = total > 0
  const oneWay = people.every(({ amount }) => amount > 0 === owed)
  const who = people.length === 1 ? people[0]!.name : `${people.length} people`
  return (
    <div className="relative flex min-h-59 min-w-0 grow basis-full flex-col justify-between gap-6 overflow-hidden block-you px-5 pt-4.5 pb-5 md:min-h-125 md:basis-0 md:px-10 md:pt-8 md:pb-8.5">
      {shape && (
        <ShapeArt
          shape={shape}
          className="absolute right-0 bottom-0 h-full fill-you-shape"
        />
      )}
      <span className="relative text-xl font-bold md:text-[1.75rem]">
        {owed ? 'You are owed' : 'You owe'}
      </span>
      <span className="relative">
        <BlockAmount
          minorUnits={Math.abs(total)}
          currency={currency}
          beside={beside}
          size="large"
        />
        <span className="mt-3.5 block text-[1.0625rem] font-semibold wrap-anywhere md:mt-5.5 md:text-[1.3125rem]">
          {oneWay ? `${owed ? 'From' : 'To'} ${who}` : 'Altogether'}
        </span>
      </span>
    </div>
  )
}

type PersonBlockProps = {
  person: PersonalBalance
  currency: string
  beside: readonly number[]
  shape: Shape | undefined
  /** Payments they made that wait for an answer. */
  paid: readonly Settlement[]
  /** Where to answer, when this block is the place for it. */
  review: string | undefined
}

function PersonBlock({
  person: { name, amount },
  currency,
  beside,
  shape,
  paid,
  review,
}: PersonBlockProps) {
  const paidAmount = paid.reduce((sum, payment) => sum + payment.amount, 0)
  const waits = paid.length > 0
  return (
    <div
      className={`relative flex h-full flex-col justify-between gap-2 overflow-hidden px-4 pt-3 pb-3.5 md:px-6 md:pt-5 md:pb-6 ${waits ? 'block-waiting' : 'block-other'}`}
    >
      {shape && (
        <ShapeArt
          shape={shape}
          className={`absolute right-0 bottom-0 h-full max-w-full ${waits ? 'fill-waiting-shape' : 'fill-other-shape'}`}
        />
      )}
      <span className="relative leading-tight font-bold wrap-anywhere md:text-xl">
        {name}
        <span className="block text-[0.9375rem] font-medium md:text-base">
          {!waits
            ? amount > 0
              ? 'Owes you'
              : 'You owe'
            : paidAmount === amount
              ? 'Says paid'
              : `Says paid ${formatMoney(paidAmount, currency)}`}
        </span>
      </span>
      <span className="relative flex flex-wrap items-end justify-between gap-2.5">
        <span className="min-w-20 flex-1">
          <BlockAmount
            minorUnits={Math.abs(amount)}
            currency={currency}
            beside={beside}
            hideCurrency
          />
        </span>
        {review && (
          <Button asChild variant="ink">
            <Link to={review}>
              Review <span className="sr-only">{name}’s payment</span>
            </Link>
          </Button>
        )}
      </span>
    </div>
  )
}

type RestOfPeopleProps = {
  groupId: string
  rest: readonly PersonalBalance[]
  currency: string
}

function RestOfPeople({ groupId, rest, currency }: RestOfPeopleProps) {
  const count = rest.length
  const sum = rest.reduce((total, { amount }) => total + amount, 0)
  const allOweYou = rest.every(({ amount }) => amount > 0)
  const oneWay = allOweYou || rest.every(({ amount }) => amount < 0)
  return (
    <Link
      to={`/groups/${groupId}/balances`}
      className="flex min-h-16 flex-wrap items-center justify-between gap-x-3 bg-settled px-4 py-2 -outline-offset-6 hover:underline md:min-h-18 md:px-6 md:text-[1.1875rem]"
    >
      <span className="font-bold">
        {!oneWay
          ? `${count} more people`
          : allOweYou
            ? `${count} more ${count === 1 ? 'owes' : 'owe'} you`
            : `You owe ${count} more`}
      </span>{' '}
      {oneWay && (
        <span className="font-medium">
          {formatMoney(Math.abs(sum), currency)} altogether
        </span>
      )}
    </Link>
  )
}

const list = new Intl.ListFormat('en-GB', { type: 'conjunction' })

type ClaimsProps = { groupId: string; claims: readonly Settlement[] }

function Claims({ groupId, claims }: ClaimsProps) {
  const [first] = claims
  const names = [...new Set(claims.map(({ payer }) => payer.displayName))]
  const shown =
    names.length > 3
      ? [...names.slice(0, 2), `${names.length - 2} others`]
      : names
  const one = claims.length === 1 && first
  return (
    <div className="mt-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 block-waiting px-5 py-4 text-lg font-bold md:px-10 md:text-xl">
      <span className="min-w-0 wrap-anywhere">
        {list.format(shown)} {names.length === 1 ? 'says' : 'say'} they’ve paid
        {one && ` ${formatMoney(one.amount, one.currency)}`}
      </span>
      <Button asChild variant="ink">
        {one ? (
          <Link to={`/groups/${groupId}/settlements/${one.id}`}>
            Review payment
          </Link>
        ) : (
          <Link to={`/groups/${groupId}/settlements`}>
            Review {claims.length} payments
          </Link>
        )}
      </Button>
    </div>
  )
}
