import type { Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import { Section } from '@/components/Section'
import { ShapeArt } from '@/components/ShapeArt'
import { Avatar } from '@/components/ui/avatar'
import { BlockAmount } from '@/money/BlockAmount'
import { formatMoney } from '@/money/money'
import { MOST_PEOPLE, PeopleBlocks } from './PeopleBlocks'
import type { MemberBalance } from './standing'

type Settlement = components['schemas']['SettlementDTO']

type MemberBalancesProps = {
  balances: readonly MemberBalance[]
  currency: string
  shapes: ReadonlyMap<string, Shape>
}

/** With more people, theirs go below the person's own on a phone. */
const MOST_BESIDE = 3

/** What each person is owed or owes in all. The largest get a block. */
export function MemberBalances({
  balances,
  currency,
  shapes,
  claims,
}: MemberBalancesProps & { claims: readonly Settlement[] }) {
  const you = balances.find(({ person }) => person.isYou)
  const others = balances.filter(({ person }) => !person.isYou)
  const shown = others.slice(0, MOST_PEOPLE)
  const isShort = shown.length <= MOST_BESIDE
  const beside = [...(you ? [you] : []), ...shown].map(({ amount }) => amount)
  const block = (balance: MemberBalance) => (
    <BalanceBlock
      balance={balance}
      currency={currency}
      beside={beside}
      shape={shapes.get(balance.userId)}
      paid={claims
        .filter(({ payer }) => payer.id === balance.userId)
        .reduce((sum, claim) => sum + claim.amount, 0)}
    />
  )
  return (
    <section aria-label="Everyone’s balance">
      <div className={`flex gap-1 ${isShort ? '' : 'max-md:flex-col'}`}>
        {you && (
          <div
            className={`grid min-w-0 flex-1 md:min-h-110 ${isShort ? 'min-h-82' : 'max-md:min-h-52 max-md:flex-none'}`}
          >
            {block(you)}
          </div>
        )}
        {shown.length > 0 && (
          <div className="flex min-w-0 flex-1 flex-col">
            <PeopleBlocks people={shown} isColumn={isShort}>
              {block}
            </PeopleBlocks>
          </div>
        )}
      </div>
    </section>
  )
}

type BalanceBlockProps = {
  balance: MemberBalance
  currency: string
  beside: readonly number[]
  shape: Shape | undefined
  /** What they say they've paid the person, still to be confirmed. */
  paid: number
}

function BalanceBlock({
  balance: { person, amount },
  currency,
  beside,
  shape,
  paid,
}: BalanceBlockProps) {
  const { isYou, short, left } = person
  const saysPaid = amount < 0 && paid > 0
  const [block, fill] =
    amount === 0
      ? ['bg-settled', 'fill-settled-shape']
      : isYou && amount > 0
        ? ['block-you', 'fill-you-shape']
        : !isYou && saysPaid
          ? ['block-waiting', 'fill-waiting-shape']
          : ['block-other', 'fill-other-shape']
  return (
    <div
      className={`relative flex size-full flex-col justify-between gap-3 overflow-hidden px-4 pt-3 pb-3.5 md:px-6 md:pt-5 md:pb-6 ${isYou ? 'max-md:pl-5 md:px-10 md:pt-8 md:pb-8.5' : ''} ${block}`}
    >
      {shape && (
        <ShapeArt
          shape={shape}
          className={`absolute right-0 bottom-0 h-full max-w-full ${fill}`}
        />
      )}
      <span className="relative text-[1.0625rem] leading-tight font-bold wrap-anywhere md:text-xl">
        {isYou ? (
          amount > 0 ? (
            'You’re owed'
          ) : amount < 0 ? (
            'You owe'
          ) : (
            'You’re square'
          )
        ) : (
          <>
            {left ? `${short} (left)` : short}
            <span className="block text-[0.9375rem] font-medium md:text-base">
              {!saysPaid
                ? standing(amount)
                : paid === -amount
                  ? 'Says paid'
                  : `Says paid ${formatMoney(paid, currency)}`}
            </span>
          </>
        )}
      </span>
      <span className="relative">
        <BlockAmount
          minorUnits={Math.abs(amount)}
          sign={amount > 0 ? '+' : amount < 0 ? '−' : undefined}
          currency={currency}
          beside={beside}
          hideCurrency={!isYou}
        />
      </span>
    </div>
  )
}

/** Everyone the blocks have no room for. */
export function OtherMembers({
  balances,
  currency,
  shapes,
}: MemberBalancesProps) {
  const rest = balances.filter(({ person }) => !person.isYou).slice(MOST_PEOPLE)
  if (rest.length === 0) return null
  return (
    <Section
      title={rest.length === 1 ? 'One other' : `The other ${rest.length}`}
    >
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18.75rem),1fr))] gap-1">
        {rest.map(({ person: { userId, name, left }, amount }) => (
          <li
            key={userId}
            className="flex min-w-0 items-center gap-3 bg-muted pr-4 leading-tight"
          >
            <Avatar
              shape={shapes.get(userId)}
              tone="quiet"
              className="h-auto min-h-12 w-12 self-stretch bg-settled"
            />
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 py-2">
              <span className="min-w-0 grow basis-32 font-semibold wrap-anywhere">
                {left ? `${name} (left)` : name}
              </span>
              <span>
                {standing(amount)}
                {amount !== 0 && (
                  <b className="font-extrabold">
                    {' '}
                    {formatMoney(Math.abs(amount), currency)}
                  </b>
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Section>
  )
}

const standing = (amount: number) =>
  amount === 0 ? 'Square' : amount > 0 ? 'Is owed' : 'Owes'
