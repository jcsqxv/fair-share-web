import { shapeNamed } from '@/account/shapes'
import { Amount, Balances, Block } from '@/components/Block'
import { Avatar } from '@/components/ui/avatar'

const Groups = () => (
  <div className="grid grid-cols-2 gap-1">
    <Block tone="you" shape="quarter" title="Flat 4B">
      Rent, food and bills
    </Block>
    <Block tone="other" shape="circle" title="Lisbon trip">
      4 days
    </Block>
    <Block tone="other" shape="domes" title="Friday lunch">
      Every week
    </Block>
    <Block tone="you" shape="diamond" title="Mum’s birthday">
      One present
    </Block>
  </div>
)

const You = () => (
  <Avatar shape={shapeNamed('quarter')} tone="you" className="size-7" />
)

const Expense = () => (
  <div className="grid grid-cols-[minmax(0,1fr)] grid-rows-[1fr_auto]">
    <Block tone="you" shape="quarter" title="Light bill">
      <Amount className="max-md:absolute max-md:top-3.5 max-md:right-5 max-md:mt-0">
        330
      </Amount>
    </Block>
    <dl className="px-5 pt-0.5 md:pt-2.5 md:pr-10 md:pb-6.5 md:pl-7 md:text-lg">
      {[
        [
          'Paid by',
          <>
            <span className="mr-2">You</span>
            <You />
          </>,
        ],
        [
          'Shared by',
          <>
            <span className="mr-2">All 3, equally</span>
            <You />
            <Avatar shape={shapeNamed('circle')} className="size-7" />
            <Avatar shape={shapeNamed('domes')} className="size-7" />
          </>,
        ],
        ['Recurring', 'Every month'],
        ['Photos', 'The receipt'],
      ].map(([term, value], index) => (
        <div
          key={index}
          className="flex min-h-11.75 items-center justify-between gap-4 border-b md:min-h-17 md:last:border-b-0"
        >
          <dt className="text-muted-foreground">{term}</dt>
          <dd className="flex flex-wrap items-center justify-end gap-1 font-medium">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  </div>
)

const Payment = () => (
  <div className="grid grid-rows-[3fr_2fr_auto] gap-1">
    <Block tone="waiting" shape="circle" title="Kofi says they paid you">
      <Amount>50</Amount>
      <p className="mt-1 md:mt-3">With a photo of the transfer</p>
    </Block>
    <Block tone="other" shape="circle" title="You say it arrived">
      Now it counts
    </Block>
    <Block tone="settled" title="You and Kofi are square" />
  </div>
)

const TourBalances = () => <Balances owed="140" kofi="50" esi="90" />

const pictures = [Groups, Expense, TourBalances, Payment]

/** What a step looks like in the app, made of its own blocks. */
export function Picture({ step }: { step: number }) {
  const Shown = pictures[step - 1]
  return Shown && <Shown />
}
