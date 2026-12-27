import type { Shape } from '@/account/shapes'
import { formatAmount } from '@/money/money'
import type { Draft, Person, Sums } from './draft'
import { MOST_BLOCKS, ShareBlocks } from './ShareBlocks'

type SharesPreviewProps = {
  draft: Draft
  people: readonly Person[]
  sums: Sums
  shapes: ReadonlyMap<string, Shape>
}

/** Everyone's share as a block. Hidden, as the form below says the same. */
export function SharesPreview({
  draft,
  people,
  sums: { total, paid, shares, problem },
  shapes,
}: SharesPreviewProps) {
  const money = (amount: number) => formatAmount(amount, draft.currency)
  const on = people.filter(({ userId }) => shares.get(userId))
  const shown = on.length > 0 ? on : people

  // With many people, only the person's own share gets a block to itself.
  const [own, others] =
    shown.length > MOST_BLOCKS
      ? [
          shown.filter(({ isYou }) => isYou),
          shown.filter(({ isYou }) => !isYou),
        ]
      : [shown, []]
  const theirs = others.reduce(
    (sum, { userId }) => sum + (shares.get(userId) ?? 0),
    0,
  )
  const gap = problem?.part === 'shares' ? problem.gap : 0

  const role = ({ userId, isYou }: Person) => {
    if (!total) return ''
    if (draft.paidBy === 'own') {
      return isYou ? 'You pay your own' : 'Pays their own'
    }
    const amount = paid.get(userId)
    return amount ? `Paid ${money(amount)}` : 'Paid nothing'
  }

  return (
    <div aria-hidden="true">
      <ShareBlocks
        blocks={[
          ...own.map((person) => {
            const { userId, isYou } = person
            const share = shares.get(userId) ?? 0
            return {
              key: userId,
              className: isYou ? 'block-you' : 'block-other',
              size: share,
              title: person.short,
              detail: role(person),
              amount: money(share),
              shape: shapes.get(userId),
              shapeClassName: isYou ? 'fill-you-shape' : 'fill-other-shape',
            }
          }),
          ...(others.length > 0
            ? [
                {
                  key: 'others',
                  className: 'block-other',
                  size: theirs,
                  title:
                    own.length > 0
                      ? `${others.length} others`
                      : `${others.length} people`,
                  amount: money(theirs),
                },
              ]
            : []),
          ...(gap !== 0
            ? [
                {
                  key: 'gap',
                  className: 'block-problem',
                  size: Math.max(Math.abs(gap), total * 0.12),
                  title: gap > 0 ? 'Left' : 'Too much',
                  detail: gap > 0 ? 'to assign' : 'in the split',
                  amount: money(Math.abs(gap)),
                },
              ]
            : []),
        ]}
      />
    </div>
  )
}
